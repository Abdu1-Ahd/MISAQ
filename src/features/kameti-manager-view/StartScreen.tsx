import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronDown, ChevronUp, Dices, Pencil, Play } from 'lucide-react'
import { Button, ConfirmDialog, InlineError } from '../../components'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { periodRepository } from '../../core/repository/periodRepository'
import { calculatePeriods, canStart } from '../../core/engine/kametiEngine'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { todayInPakistan } from '../../core/dates/dateUtils'
import { gate } from '../kameti-shared/gate'
import { formatDayMonth, useKameti } from '../kameti-shared/useKameti'
import { KametiFrame, SyncNote } from './KametiFrame'
import { draw } from './managerModel'
import { APP_TIMEZONE } from '../../core/config/constants'
import type { UserId } from '../../types/common'

/** Karachi midnight of a yyyy-mm-dd day, as an ISO instant. */
const karachiMidnight = (day: string) => new Date(`${day}T00:00:00+05:00`).toISOString()

const longDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: APP_TIMEZONE })
const every = { days: 'day', weeks: 'week', months: 'month' }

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

/** S-06 Start: pick the first turn date, set the turn order, start the Kameti. */
export default function StartScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const navigate = useNavigate()
  const dateRef = useRef<HTMLInputElement>(null)
  const [day, setDay] = useState(todayInPakistan)
  const [picked, setPicked] = useState(() => savedOrder(id))
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const blocked = gate(data, true)
  if (blocked) return blocked
  const { kameti } = data.detail!
  const firstTurnDate = karachiMidnight(day)
  // A typed date can ignore the field's `min`, and a Start cannot be undone.
  const inPast = day < todayInPakistan()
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

  async function start() {
    setSaving(true)
    setError(null)
    const nowIso = new Date().toISOString()
    const started = { ...kameti, status: 'active' as const, memberOrder: order, firstTurnDate, startedAt: nowIso, memberCap: order.length, updatedAt: nowIso, version: kameti.version + 1 }
    try {
      await kametiRepository.saveWithSync(started, 'startKameti')
      await periodRepository.ensurePeriods(started, new Date())
      localStorage.removeItem(orderKey(id))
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

  return (
    <KametiFrame
      data={data}
      title="Who goes first?"
      subtitle="Set the turns"
      back={`/kameti/${kameti.id}/members`}
      footer={
        <>
          {inPast ? <InlineError message="The first turn cannot be in the past. Pick today or later." /> : error && <InlineError message={error} />}
          <SyncNote />
          <Button variant="secondary-outline" className="w-full bg-primary-tint" icon={<Dices className="size-5" />} onClick={() => keep(draw(order))}>
            Draw
          </Button>
          <Button className="w-full" icon={<Play className="size-5" />} loading={saving} disabled={inPast || !canStart(kameti, true) || kameti.memberOrder.length < 2} onClick={() => setConfirming(true)}>
            Start
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-3 rounded-2xl bg-mint-subtle py-2 pr-2 pl-4">
        <div className="min-w-0 flex-1">
          <p className="text-base text-ink-muted">First turn</p>
          <p className="text-base font-bold">
            {longDay.format(new Date(firstTurnDate))}, then every {kameti.frequencyValue > 1 ? `${kameti.frequencyValue} ${kameti.frequencyUnit}` : every[kameti.frequencyUnit]}
          </p>
        </div>
        <label className="touch-target relative inline-flex cursor-pointer items-center justify-center rounded-full text-primary has-focus-visible:outline-3 has-focus-visible:outline-focus-ring">
          <Pencil className="size-6" />
          <span className="sr-only">Change first turn date</span>
          <input
            ref={dateRef}
            type="date"
            min={todayInPakistan()}
            value={day}
            onChange={(event) => event.target.value && setDay(event.target.value)}
            onClick={() => dateRef.current?.showPicker?.()}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
      <ol>
        {turns.map((turn, index) => (
          <li key={turn.userId} className="flex min-h-14 items-center gap-2 border-b border-border-subtle last:border-b-0">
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
              <span className="tnum text-base text-ink-muted">{formatDayMonth(turn.startDate)}</span>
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
      <ConfirmDialog
        open={confirming}
        title={early ? `${order.length} × ${kameti.amount.toLocaleString('en-IN')} = ${sum(order.length)}` : 'Start the Kameti?'}
        message={early ? `With ${kameti.memberCap} people it is ${sum(kameti.memberCap)}. The order and members are locked.` : `Start with ${order.length} members? The order and members are locked.`}
        confirmLabel={early ? `Start with ${order.length}` : 'Start'}
        cancelLabel={early ? 'Wait' : 'Cancel'}
        loading={saving}
        onConfirm={() => {
          setConfirming(false)
          void start()
        }}
        onCancel={() => setConfirming(false)}
      />
    </KametiFrame>
  )
}
