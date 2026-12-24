import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { Button, CalendarTile, ConfirmDialog, InlineError, Screen } from '../../components'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { periodRepository } from '../../core/repository/periodRepository'
import { calculatePeriods, canStart } from '../../core/engine/kametiEngine'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { APP_TIMEZONE } from '../../core/config/constants'
import { gate } from '../kameti-shared/gate'
import { formatDayMonth, frequencyLabel, useKameti } from '../kameti-shared/useKameti'
import { cn } from '../../utils/cn'
import type { UserId } from '../../types/common'

/** Today's date in Karachi as yyyy-mm-dd (en-CA formats ISO-style). */
const karachiToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE }).format(new Date())
/** Karachi midnight of a yyyy-mm-dd day, as an ISO instant. */
const karachiMidnight = (day: string) => new Date(`${day}T00:00:00+05:00`).toISOString()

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
  const [day, setDay] = useState(karachiToday)
  const [picked, setPicked] = useState(() => savedOrder(id))
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const blocked = gate(data, true)
  if (blocked) return blocked
  const { kameti } = data.detail!
  const firstTurnDate = karachiMidnight(day)
  // A typed date can ignore the field's `min`, and a Start cannot be undone.
  const inPast = day < karachiToday()
  // The Manager's order, kept right if someone joins or leaves while this screen is open.
  const order = [...picked.filter((member) => kameti.memberOrder.includes(member)), ...kameti.memberOrder.filter((member) => !picked.includes(member))]
  const turns = calculatePeriods({ ...kameti, memberOrder: order, firstTurnDate })

  function move(from: number, to: number) {
    const next = [...order]
    next.splice(to, 0, ...next.splice(from, 1))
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

  return (
    <Screen
      title="Start"
      back={`/kameti/${kameti.id}/members`}
      footer={
        <>
          {inPast ? <InlineError message="The first turn cannot be in the past. Pick today or later." /> : error && <InlineError message={error} />}
          <Button className="w-full" loading={saving} disabled={inPast || !canStart(kameti, true) || kameti.memberOrder.length < 2} onClick={() => setConfirming(true)}>
            Start
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-4 rounded-2xl border-[1.5px] border-mint-border bg-mint-subtle p-4">
        <CalendarTile date={firstTurnDate} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold text-ink">First turn</p>
          <p className="text-base text-ink-muted">
            <span className="whitespace-nowrap">{formatCurrency(kameti.amount)}</span> · {frequencyLabel(kameti)}
          </p>
        </div>
        <label className="touch-target relative inline-flex cursor-pointer items-center justify-center rounded-full text-primary hover:bg-primary-tint has-focus-visible:outline-3 has-focus-visible:outline-focus-ring">
          <Pencil className="size-5" />
          <span className="sr-only">Change first turn date</span>
          <input
            ref={dateRef}
            type="date"
            min={karachiToday()}
            value={day}
            onChange={(event) => event.target.value && setDay(event.target.value)}
            onClick={() => dateRef.current?.showPicker?.()}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
      <ol className="rounded-2xl border border-border-subtle bg-card px-3 py-1">
        {turns.map((turn, index) => (
          <li key={turn.userId} className="flex min-h-12 items-center gap-3">
            <select
              aria-label={`Position of ${data.nameOf(turn.userId)}`}
              value={index}
              onChange={(event) => move(index, Number(event.target.value))}
              className={cn('tnum h-11 w-16 shrink-0 rounded-lg border-[1.5px] px-2 text-base font-bold', index === 0 ? 'border-primary bg-primary text-on-primary' : 'border-mint-border bg-mint-subtle text-primary')}
            >
              {turns.map((_, position) => (
                <option key={position} value={position} className="bg-card text-ink">
                  {position + 1}
                </option>
              ))}
            </select>
            {/* The date drops under the name when the row is too narrow for both. */}
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 py-1">
              <span className="min-w-0 flex-1 basis-24 text-base font-medium wrap-anywhere text-ink">{data.nameOf(turn.userId)}</span>
              <span className="tnum text-base text-ink-muted">{formatDayMonth(turn.startDate)}</span>
            </span>
          </li>
        ))}
      </ol>
      <ConfirmDialog
        open={confirming}
        title="Start the Kameti?"
        message={`Start with ${order.length} members? The order and members are locked.`}
        confirmLabel="Start"
        loading={saving}
        onConfirm={() => {
          setConfirming(false)
          void start()
        }}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  )
}
