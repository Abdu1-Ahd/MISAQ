import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { Button, CalendarTile, InlineError, Screen } from '../../components'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { periodRepository } from '../../core/repository/periodRepository'
import { calculatePeriods, canStart } from '../../core/engine/kametiEngine'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { APP_TIMEZONE } from '../../core/config/constants'
import { gate } from '../kameti-shared/gate'
import { formatDayMonth, frequencyLabel, useKameti } from '../kameti-shared/useKameti'
import { cn } from '../../utils/cn'

/** Today's date in Karachi as yyyy-mm-dd (en-CA formats ISO-style). */
const karachiToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE }).format(new Date())
/** Karachi midnight of a yyyy-mm-dd day, as an ISO instant. */
const karachiMidnight = (day: string) => new Date(`${day}T00:00:00+05:00`).toISOString()

/** S-06 Start: pick the first turn date, review the turn order, start the Kameti. */
export default function StartScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const navigate = useNavigate()
  const dateRef = useRef<HTMLInputElement>(null)
  const [day, setDay] = useState(karachiToday)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const blocked = gate(data, true)
  if (blocked) return blocked
  const { kameti } = data.detail!
  const firstTurnDate = karachiMidnight(day)
  const turns = calculatePeriods({ ...kameti, firstTurnDate })

  async function start() {
    setSaving(true)
    setError(null)
    const nowIso = new Date().toISOString()
    const started = { ...kameti, status: 'active' as const, firstTurnDate, startedAt: nowIso, memberCap: kameti.memberOrder.length, updatedAt: nowIso, version: kameti.version + 1 }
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
          {error && <InlineError message={error} />}
          <Button className="w-full" loading={saving} disabled={!canStart(kameti, true) || kameti.memberOrder.length < 2} onClick={() => void start()}>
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
            {formatCurrency(kameti.amount)} · {frequencyLabel(kameti)}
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
            <span className={cn('tnum flex size-7 items-center justify-center rounded-full text-xs font-bold', index === 0 ? 'bg-primary text-on-primary' : 'bg-mint-subtle text-primary')}>
              {index + 1}
            </span>
            <span className="flex-1 text-base font-medium text-ink">{data.nameOf(turn.userId)}</span>
            <span className="tnum text-base text-ink-muted">{formatDayMonth(turn.startDate)}</span>
          </li>
        ))}
      </ol>
    </Screen>
  )
}
