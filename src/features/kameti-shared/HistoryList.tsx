import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { ProgressBar } from '../../components'
import { formatDayMonth, formatMonthShort, paymentSummary } from './useKameti'
import { cn } from '../../utils/cn'
import type { Kameti, Period } from '../../types/kameti'

interface HistoryListProps {
  kameti: Kameti
  periods: Period[]
  now: Date
  nameOf: (member: string) => string
  /** The Manager's way into that turn's payments. */
  href?: (period: Period) => string
}

/** Every turn so far, newest first. Each opens to who paid, who is pending and what was changed. */
export function HistoryList({ kameti, periods, now, nameOf, href }: HistoryListProps) {
  const started = periods.filter((period) => Date.parse(period.startDate) <= now.getTime()).reverse()
  if (started.length === 0) return <p className="py-6 text-center text-base text-ink-muted">No turns yet.</p>
  return (
    <ul className="flex flex-col gap-3">
      {started.map((period) => {
        const { paid, total, roster } = paymentSummary(kameti, period, now)
        // Weekly turns need the day, or every row reads "Jan".
        const label = kameti.frequencyUnit === 'months' ? formatMonthShort(period.startDate) : formatDayMonth(period.startDate)
        const names = (done: boolean) => roster.filter((member) => (period.payments[member]?.status === 'paid') === done).map(nameOf)
        const changes = [...(period.history ?? [])].reverse()
        return (
          <li key={period.id}>
            <details className="group rounded-2xl border border-border-subtle bg-card">
              <summary className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3">
                <span className="tnum w-14 text-base font-semibold text-ink">{label}</span>
                <ProgressBar value={paid} max={total} className="flex-1" />
                <span className={cn('tnum w-12 text-right text-base font-semibold', paid === total ? 'text-primary' : 'text-ink-muted')}>
                  {paid}/{total}
                </span>
                <ChevronDown aria-hidden className="size-5 shrink-0 text-ink-muted group-open:rotate-180" />
              </summary>
              <div className="flex flex-col gap-3 px-4 pb-3 text-base wrap-anywhere text-ink">
                {[true, false].map((done) => {
                  const list = names(done)
                  return (
                    list.length > 0 && (
                      <div key={String(done)}>
                        <h3 className="font-semibold">
                          {done ? 'Paid' : 'Pending'} ({list.length})
                        </h3>
                        <p className="text-ink-muted">{list.join(', ')}</p>
                      </div>
                    )
                  )
                })}
                <div>
                  <h3 className="font-semibold">Changes</h3>
                  {changes.length === 0 ? (
                    <p className="text-ink-muted">No changes recorded.</p>
                  ) : (
                    <ul className="text-ink-muted">
                      {changes.map((change, index) => (
                        <li key={index}>
                          {formatDayMonth(change.at)} · {nameOf(change.uid)} marked {change.status === 'paid' ? 'Paid' : 'Pending'}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {href && (
                  <Link to={href(period)} aria-label={`${label}: ${paid} of ${total} paid. Open`} className="touch-target flex items-center justify-center rounded-xl font-semibold text-primary hover:bg-mint-subtle">
                    Open payments
                  </Link>
                )}
              </div>
            </details>
          </li>
        )
      })}
    </ul>
  )
}
