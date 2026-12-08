import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronDown, ChevronUp, Pencil } from 'lucide-react'
import { Button, CalendarTile, InlineError, Screen } from '../../components'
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

const moveButton = 'touch-target inline-flex items-center justify-center rounded-full text-primary hover:bg-mint-subtle disabled:opacity-25'

/** S-06 Start: pick the first turn date, set the turn order, start the Kameti. */
export default function StartScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const navigate = useNavigate()
  const dateRef = useRef<HTMLInputElement>(null)
  const [day, setDay] = useState(karachiToday)
  const [picked, setPicked] = useState<UserId[]>([])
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

  function move(index: number, by: -1 | 1) {
    const next = [...order]
    ;[next[index], next[index + by]] = [next[index + by]!, next[index]!]
    setPicked(next)
  }

  async function start() {
    setSaving(true)
    setError(null)
    const nowIso = new Date().toISOString()
    const started = { ...kameti, status: 'active' as const, memberOrder: order, firstTurnDate, startedAt: nowIso, memberCap: order.length, updatedAt: nowIso, version: kameti.version + 1 }
    try {
      await kametiRepository.saveWithSync(started, 'startKameti')
      await periodRepository.ensurePeriods(started, new Date())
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
          <Button className="w-full" loading={saving} disabled={inPast || !canStart(kameti, true) || kameti.memberOrder.length < 2} onClick={() => void start()}>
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
        <label className="touch-target relative inline-flex cursor-pointer items-center justify-center rounded-full text-primary hover:bg-primary-tint">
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
            <span className={cn('tnum flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold', index === 0 ? 'bg-primary text-on-primary' : 'bg-mint-subtle text-primary')}>
              {index + 1}
            </span>
            {/* The date drops under the name when the row is too narrow for both. */}
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 py-1">
              <span className="min-w-0 flex-1 basis-24 text-base font-medium text-ink">{data.nameOf(turn.userId)}</span>
              <span className="tnum text-base text-ink-muted">{formatDayMonth(turn.startDate)}</span>
            </span>
            <span className="flex">
              <button type="button" className={moveButton} disabled={index === 0} aria-label={`Move ${data.nameOf(turn.userId)} earlier`} onClick={() => move(index, -1)}>
                <ChevronUp className="size-5" />
              </button>
              <button type="button" className={moveButton} disabled={index === turns.length - 1} aria-label={`Move ${data.nameOf(turn.userId)} later`} onClick={() => move(index, 1)}>
                <ChevronDown className="size-5" />
              </button>
            </span>
          </li>
        ))}
      </ol>
    </Screen>
  )
}
