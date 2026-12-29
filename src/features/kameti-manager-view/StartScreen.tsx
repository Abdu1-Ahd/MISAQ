import { useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, ChevronUp, Dices, Pencil, Play } from 'lucide-react'
import { Button, ConfirmDialog, InlineError } from '../../components'
import { periodRepository } from '../../core/repository/periodRepository'
import { calculatePeriods, canStart } from '../../core/engine/kametiEngine'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { todayInPakistan } from '../../core/dates/dateUtils'
import { gate } from '../kameti-shared/gate'
import { formatDayMonth, turnLabel, useKameti } from '../kameti-shared/useKameti'
import { isDay, karachiMidnight, runningDates } from '../kameti-create/runningModel'
import { APP_TIMEZONE } from '../../core/config/constants'
import { MonthPeople, PastMonths } from './PastTurns'
import { Roll } from '../../components/ui/Roll'
import { KametiFrame, SyncNote } from './KametiFrame'
import { draw } from './managerModel'
import type { UserId } from '../../types/common'

const every = { days: 'day', weeks: 'week', months: 'month' }
// With the year: a Start cannot be undone, and a wrong year must show.
const fullDay = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: APP_TIMEZONE })

/** The unsaved turn order stays on this phone, so Back or a reload does not lose it. */
const orderKey = (id: string | undefined) => `misaq:turn-order:${id}`
function savedOrder(id: string | undefined): UserId[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(orderKey(id)) ?? '[]')
    return Array.isArray(saved) ? (saved as UserId[]) : []
  } catch {
    return []
  }
}

/** A Running Kameti's date and ticks, kept on this phone like the order. A tick is a change from the usual: past turns paid, this one not. */
const marksKey = (id: string | undefined) => `misaq:running:${id}`
function savedMarks(id: string | undefined): { day?: string; changed: Record<number, UserId[]> } {
  try {
    const saved = JSON.parse(localStorage.getItem(marksKey(id)) ?? 'null') as { day?: string; changed?: Record<number, UserId[]> } | null
    return { day: isDay(saved?.day) ? saved.day : undefined, changed: saved?.changed ?? {} }
  } catch {
    return { changed: {} }
  }
}

/**
 * Start: pick the first turn date, set the turn order, start the Kameti. One already running on
 * paper (Figma A5 to A7) also records who had paid: `?step=past`, then `?step=now`.
 */
export default function StartScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const navigate = useNavigate()
  const dateRef = useRef<HTMLInputElement>(null)
  const [marks, setMarks] = useState(() => savedMarks(id))
  const [params, setParams] = useSearchParams()
  const [picked, setPicked] = useState(() => savedOrder(id))
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const blocked = gate(data, true)
  if (blocked) return blocked
  const detail = data.detail!
  const { kameti } = detail
  const uid = data.uid!
  if (kameti.status !== 'processing' && !saving) return <Navigate to={`/kameti/${kameti.id}/manager`} replace />
  const running = Boolean(kameti.firstTurnDate)
  const day = marks.day ?? (kameti.firstTurnDate ? todayInPakistan(new Date(kameti.firstTurnDate)) : todayInPakistan())
  const firstTurnDate = karachiMidnight(day)
  const today = todayInPakistan()
  const yearAhead = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`
  // A typed date can ignore the field's limits, and a Start cannot be undone.
  const dateError = running
    ? runningDates(day, kameti.memberOrder.length, kameti.frequencyUnit === 'weeks' ? 'weeks' : 'months').error
    : day < today ? 'The first turn cannot be in the past. Pick today or later.'
    : day > yearAhead ? 'Pick a first turn within a year from today.' : undefined
  const full = kameti.memberIds.length >= kameti.memberCap
  // The Manager's order, kept right if someone joins or leaves while this screen is open.
  const order = [...picked.filter((member) => kameti.memberOrder.includes(member)), ...kameti.memberOrder.filter((member) => !picked.includes(member))]
  const turns = calculatePeriods({ ...kameti, memberOrder: order, firstTurnDate })

  function move(from: number, to: number) {
    const next = [...order]
    next.splice(to, 0, ...next.splice(from, 1))
    keep(next)
  }

  function keep(next: UserId[]) {
    setPicked(next)
    localStorage.setItem(orderKey(id), JSON.stringify(next))
  }

  const past = turns.filter((turn) => Date.parse(turn.endDate) <= data.now.getTime())
  const current = turns[past.length]
  const isPaid = (turn: number, member: UserId) => (turn < past.length) !== Boolean(marks.changed[turn]?.includes(member))
  const paidCount = (turn: number) => kameti.memberIds.filter((member) => isPaid(turn, member)).length

  function keepMarks(next: typeof marks) {
    setMarks(next)
    localStorage.setItem(marksKey(id), JSON.stringify(next))
  }

  function toggle(turn: number, member: UserId) {
    const list = marks.changed[turn] ?? []
    keepMarks({ ...marks, changed: { ...marks.changed, [turn]: list.includes(member) ? list.filter((other) => other !== member) : [...list, member] } })
  }

  async function start() {
    setSaving(true)
    setError(null)
    const nowIso = new Date().toISOString()
    const started = { ...kameti, status: 'active' as const, memberOrder: order, firstTurnDate, startedAt: nowIso, memberCap: order.length, updatedAt: nowIso, version: kameti.version + 1 }
    const paid = running
      ? Object.fromEntries(turns.slice(0, past.length + 1).map((turn) => [turn.periodIndex, kameti.memberIds.filter((member) => isPaid(turn.periodIndex, member))]))
      : undefined
    try {
      await periodRepository.start(started, paid)
      // The order and ticks stay on the phone: the server may yet refuse this Start, and they are not read once it is running.
      navigate(`/kameti/${kameti.id}/manager`, { replace: true })
    } catch {
      setError('Not saved. Try again.')
      setSaving(false)
    }
  }

  // Starting before everyone joined shrinks what each turn pays out, so say by how much.
  const early = order.length < kameti.memberCap
  const sum = (people: number) => formatCurrency(kameti.amount * people)
  const arrow = 'touch-target flex items-center justify-center rounded-full text-primary disabled:opacity-30'

  const base = `/kameti/${kameti.id}`
  const confirm = (
    <ConfirmDialog
      open={confirming}
      title={running ? 'Add this Kameti?' : early ? `${order.length} × ${kameti.amount.toLocaleString('en-IN')} = ${sum(order.length)}` : 'Start the Kameti?'}
      message={`First turn ${fullDay.format(new Date(firstTurnDate))}. ` + (running ? `${order.length} members. The order and members are locked.` : early ? `With ${kameti.memberCap} people it is ${sum(kameti.memberCap)}. The order and members are locked.` : `Start with ${order.length} members? The order and members are locked.`)}
      confirmLabel={running ? 'Add Kameti' : early ? `Start with ${order.length}` : 'Start'}
      cancelLabel={early ? 'Wait' : 'Cancel'}
      loading={saving}
      onConfirm={() => {
        setConfirming(false)
        void start()
      }}
      onCancel={() => setConfirming(false)}
    />
  )
  const problem = dateError ? <InlineError message={dateError} /> : error && <InlineError message={error} />

  // The later steps need a full Kameti and a date that works; otherwise the order step says why.
  const step = running && full && !dateError && current ? params.get('step') : null
  const month = Number(params.get('month') ?? NaN)
  const open = step === 'past' ? past[month] : undefined

  if (open) {
    return (
      <KametiFrame data={data} title={turnLabel(kameti, open.startDate)} subtitle={`${paidCount(open.periodIndex)} of ${kameti.memberIds.length} paid`} back={`${base}/start?step=past`} footer={<Button className="w-full" onClick={() => setParams({ step: 'past' })}>Done</Button>}>
        <MonthPeople detail={detail} uid={uid} now={data.now} isPaid={(member) => isPaid(open.periodIndex, member)} onToggle={(member) => toggle(open.periodIndex, member)} />
      </KametiFrame>
    )
  }

  if (step === 'past' && past.length) {
    return (
      <KametiFrame data={data} title="Past turns" subtitle="Step 6 of 6" back={`${base}/start`} footer={<Button className="w-full" onClick={() => setParams({ step: 'now' })}>All correct</Button>}>
        <div>
          <h2 className="text-xl font-extrabold">{past.every((turn) => paidCount(turn.periodIndex) === kameti.memberIds.length) ? 'Everyone marked paid' : 'Past turns'}</h2>
          <p className="text-base text-ink-muted">Tap a turn to change it</p>
        </div>
        <PastMonths detail={detail} turns={past} paidCount={(turn) => paidCount(turn.periodIndex)} nameOf={data.nameOf} onOpen={(turn) => setParams({ step: 'past', month: String(turn.periodIndex) })} />
      </KametiFrame>
    )
  }

  if (step === 'now') {
    return (
      <KametiFrame
        data={data}
        title={turnLabel(kameti, current!.startDate)}
        subtitle={`${paidCount(current!.periodIndex)} of ${kameti.memberIds.length} paid`}
        back={past.length ? `${base}/start?step=past` : `${base}/start`}
        footer={
          <>
            {problem}
            <SyncNote />
            <Button className="w-full" loading={saving} onClick={() => setConfirming(true)}>Add Kameti</Button>
          </>
        }
      >
        <MonthPeople detail={detail} uid={uid} now={data.now} isPaid={(member) => isPaid(current!.periodIndex, member)} onToggle={(member) => toggle(current!.periodIndex, member)} />
        {confirm}
      </KametiFrame>
    )
  }

  return (
    <KametiFrame
      data={data}
      title={running ? 'Turn order' : 'Who goes first?'}
      subtitle={running ? 'Step 5 of 6' : 'Set the turns'}
      back={`${base}/members`}
      footer={
        <>
          {problem}
          <SyncNote />
          {running ? (
            <>
              {!full && <p className="text-center text-base text-ink-muted">Everyone must join first.</p>}
              <Button className="w-full" disabled={!full || Boolean(dateError)} onClick={() => setParams({ step: past.length ? 'past' : 'now' })}>
                Next
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary-outline" className="w-full bg-primary-tint" icon={<Dices className="size-5" />} onClick={() => keep(draw(order))}>
                Draw
              </Button>
              <Button className="w-full" icon={<Play className="size-5" />} loading={saving} disabled={Boolean(dateError) || !canStart(kameti, true) || kameti.memberOrder.length < 2} onClick={() => setConfirming(true)}>
                Start
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="flex items-center gap-3 rounded-2xl bg-mint-subtle py-2 pr-2 pl-4">
        <div className="min-w-0 flex-1">
          <p className="text-base text-ink-muted">First turn</p>
          <p className="text-base font-bold">
            {fullDay.format(new Date(firstTurnDate))}, then every {kameti.frequencyValue > 1 ? `${kameti.frequencyValue} ${kameti.frequencyUnit}` : every[kameti.frequencyUnit]}
          </p>
        </div>
        <label className="touch-target relative inline-flex cursor-pointer items-center justify-center rounded-full text-primary has-focus-visible:outline-3 has-focus-visible:outline-focus-ring">
          <Pencil className="size-6" />
          <span className="sr-only">Change first turn date</span>
          <input
            ref={dateRef}
            type="date"
            min={running ? undefined : today}
            max={running ? today : yearAhead}
            // Not `value`: resetting it while a date is being typed saves the wrong day.
            defaultValue={day}
            // Other months, so what was ticked no longer means the same.
            onChange={(event) => isDay(event.target.value) && keepMarks({ day: event.target.value, changed: {} })}
            onClick={() => dateRef.current?.showPicker?.()}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
      <ol>
        {turns.map((turn, index) => (
          <li key={turn.userId} data-row className="flex min-h-14 items-center gap-2 border-b border-border-subtle last:border-b-0">
            {/* Tapping the number jumps to any place, which 40 people need. */}
            <select
              aria-label={`Position of ${data.nameOf(turn.userId)}`}
              value={index}
              onChange={(event) => move(index, Number(event.target.value))}
              className="tnum size-12 shrink-0 appearance-none rounded-full border-[1.5px] border-mint-border bg-mint-subtle text-center text-base font-bold text-primary [text-align-last:center]"
            >
              {turns.map((_, position) => (
                <option key={position} value={position}>
                  {position + 1}
                </option>
              ))}
            </select>
            {/* The date drops under the name when the row is too narrow for both. */}
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 py-1">
              <span className="min-w-0 flex-1 basis-20 text-base font-bold wrap-anywhere">{data.nameOf(turn.userId)}</span>
              {running && turn.periodIndex < past.length ? (
                <span className="flex items-center gap-1 text-base font-bold text-success-dark">
                  <Check aria-hidden className="size-4" /> Got it
                </span>
              ) : (
                <span className="tnum text-base text-ink-muted"><Roll>{formatDayMonth(turn.startDate)}</Roll></span>
              )}
            </span>
            <span className="flex shrink-0">
              <button type="button" aria-label={`Move ${data.nameOf(turn.userId)} up`} disabled={index === 0} onClick={() => move(index, index - 1)} className={arrow}>
                <ChevronUp className="size-6" />
              </button>
              <button type="button" aria-label={`Move ${data.nameOf(turn.userId)} down`} disabled={index === turns.length - 1} onClick={() => move(index, index + 1)} className={arrow}>
                <ChevronDown className="size-6" />
              </button>
            </span>
          </li>
        ))}
      </ol>
      {confirm}
    </KametiFrame>
  )
}
