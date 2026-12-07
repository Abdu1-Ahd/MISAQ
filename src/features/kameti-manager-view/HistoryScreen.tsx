import { useParams } from 'react-router-dom'
import { ProgressBar, Screen, usePane } from '../../components'
import { DeleteKametiButton, ManagerTabs } from './managerPane'
import { countPayments } from '../../core/engine/kametiEngine'
import { gate } from '../kameti-shared/gate'
import { formatMonthShort, useKameti } from '../kameti-shared/useKameti'
import { cn } from '../../utils/cn'

/** S-15 Payment history: paid count for every turn so far, newest first. */
export default function HistoryScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const pane = usePane()
  const blocked = gate(data, true)
  if (blocked) return blocked
  const { kameti, periods } = data.detail!
  const total = kameti.memberOrder.length
  const started = periods.filter((period) => Date.parse(period.startDate) <= data.now.getTime()).reverse()

  return (
    <Screen
      title={pane ? kameti.name : 'History'}
      back={`/kameti/${kameti.id}/manager`}
      tabs={<ManagerTabs kameti={kameti} />}
      actions={pane && <DeleteKametiButton kameti={kameti} />}
    >
      {started.length === 0 && <p className="py-10 text-center text-base text-ink-muted">No turns yet.</p>}
      <ul className="flex flex-col gap-3">
        {started.map((period) => {
          const { paid } = countPayments(period.payments)
          return (
            <li key={period.id} className="flex items-center gap-4 rounded-2xl border border-border-subtle bg-card px-4 py-3">
              <span className="w-10 text-base font-semibold text-ink">{formatMonthShort(period.startDate)}</span>
              <ProgressBar value={paid} max={total} className="flex-1" />
              <span className={cn('tnum w-12 text-right text-base font-semibold', paid === total ? 'text-primary' : 'text-ink-muted')}>
                {paid}/{total}
              </span>
            </li>
          )
        })}
      </ul>
    </Screen>
  )
}
