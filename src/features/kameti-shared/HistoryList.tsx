import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Seat } from '../../components/circle/Seat'
import { Ring } from '../dashboard/KametiRow'
import { pictureIn } from '../dashboard/homeModel'
import { formatDayMonth, paymentSummary, turnLabel } from './useKameti'
import type { KametiDetail } from '../../core/repository/kametiRepository'
import type { Period } from '../../types/kameti'

interface HistoryListProps {
  detail: KametiDetail
  now: Date
  nameOf: (member: string) => string
  /** The Manager's way into that turn's payments. */
  href?: (period: Period) => string
}

/** Every turn so far, newest first. Each opens to who paid, who still owes and what was changed. */
export function HistoryList({ detail, now, nameOf, href }: HistoryListProps) {
  const { kameti, periods } = detail
  const started = periods.filter((period) => Date.parse(period.startDate) <= now.getTime()).reverse()
  if (started.length === 0) return <p className="py-6 text-center text-base text-ink-muted">No turns yet.</p>
  return (
    <ul>
      {started.map((period) => {
        const { paid, total, roster } = paymentSummary(kameti, period, now)
        const label = turnLabel(kameti, period.startDate)
        const holder = nameOf(period.turnHolderUid)
        const changes = [...(period.history ?? [])].reverse()
        return (
          <li key={period.id} className="border-b border-border-subtle last:border-b-0">
            <details className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-2">
                <Ring id={`history:${kameti.id}:${period.id}`} text={`${paid}/${total}`} share={total ? paid / total : 0} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-base font-bold">{label}</span>
                  <span className="text-base wrap-anywhere text-ink-muted">{holder === 'You' ? 'Your turn' : `${holder}’s turn`}</span>
                </span>
                <span className="sr-only">
                  {paid} of {total} paid
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-primary transition-transform duration-300 group-open:rotate-90" />
              </summary>
              <div className="mb-2 flex flex-col gap-3 rounded-2xl bg-mint-subtle p-3 text-base wrap-anywhere">
                {[true, false].map((done) => {
                  const list = roster.filter((member) => (period.payments[member]?.status === 'paid') === done)
                  return (
                    list.length > 0 && (
                      <div key={String(done)}>
                        <h3 className="font-semibold text-ink-muted">{done ? 'Paid' : 'Still due'}</h3>
                        <ul className="mt-1 flex flex-wrap gap-2">
                          {list.map((member) => (
                            <li key={member} className="flex w-14 flex-col items-center text-center text-sm">
                              <Seat state={done ? 'paid' : 'due'} size={40} picture={pictureIn(detail, member)} name={nameOf(member)} />
                              <span className="w-full truncate">{nameOf(member)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )
                  )
                })}
                <div>
                  <h3 className="font-semibold text-ink-muted">Changes</h3>
                  {changes.length === 0 ? (
                    <p>No changes recorded.</p>
                  ) : (
                    <ul>
                      {changes.map((change, index) => (
                        <li key={index}>
                          {formatDayMonth(change.at)} · {nameOf(change.uid)} marked {change.status === 'paid' ? 'Paid' : 'Pending'}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {href && (
                  <Link to={href(period)} aria-label={`${label}: ${paid} of ${total} paid. Open`} className="touch-target flex items-center justify-center rounded-button border border-mint-border bg-card font-bold text-primary">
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
