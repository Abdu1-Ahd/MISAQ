import { Link } from 'react-router-dom'
import { ProgressBar } from '../../components'
import { formatDayMonth, formatMonthShort, paymentSummary } from './useKameti'
import { cn } from '../../utils/cn'
import type { Kameti, Period } from '../../types/kameti'

/** Paid count for every turn so far, newest first. With `href` each row opens that turn (late payments). */
export function HistoryList({ kameti, periods, now, href }: { kameti: Kameti; periods: Period[]; now: Date; href?: (period: Period) => string }) {
  const started = periods.filter((period) => Date.parse(period.startDate) <= now.getTime()).reverse()
  if (started.length === 0) return <p className="py-6 text-center text-base text-ink-muted">No turns yet.</p>
  const row = 'flex items-center gap-4 rounded-2xl border border-border-subtle bg-card px-4 py-3'
  return (
    <ul className="flex flex-col gap-3">
      {started.map((period) => {
        const { paid, total } = paymentSummary(kameti, period, now)
        // Weekly turns need the day, or every row reads "Jan".
        const label = kameti.frequencyUnit === 'months' ? formatMonthShort(period.startDate) : formatDayMonth(period.startDate)
        const body = (
          <>
            <span className="tnum w-14 text-base font-semibold text-ink">{label}</span>
            <ProgressBar value={paid} max={total} className="flex-1" />
            <span className={cn('tnum w-12 text-right text-base font-semibold', paid === total ? 'text-primary' : 'text-ink-muted')}>
              {paid}/{total}
            </span>
          </>
        )
        return (
          <li key={period.id}>
            {href ? (
              <Link to={href(period)} aria-label={`${label}: ${paid} of ${total} paid. Open`} className={cn(row, 'active:opacity-80')}>
                {body}
              </Link>
            ) : (
              <div className={row}>{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
