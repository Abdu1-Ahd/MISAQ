import { useParams } from 'react-router-dom'
import { KametiFrame, SyncNote } from './KametiFrame'
import { HistoryList } from '../kameti-shared/HistoryList'
import { gate } from '../kameti-shared/gate'
import { useKameti } from '../kameti-shared/useKameti'
import { useIsDesktop } from '../../hooks/useIsDesktop'

/** S-15 Payment history: every turn so far, newest first; open one to see who paid, or go on to record a late payment. */
export default function HistoryScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const desktop = useIsDesktop()
  const blocked = gate(data)
  if (blocked) return blocked
  const { kameti, periods } = data.detail!

  const count = periods.filter((period) => Date.parse(period.startDate) <= data.now.getTime()).length
  const unit = { days: 'day', weeks: 'week', months: 'month' }[kameti.frequencyUnit]

  return (
    <KametiFrame data={data} tab={data.isManager ? 'history' : undefined} title="History" subtitle={`${count} ${count === 1 ? unit : `${unit}s`} so far`} back={data.isManager ? (desktop ? '/dashboard' : `/kameti/${kameti.id}/manager`) : `/kameti/${kameti.id}/turns`} footer={data.isManager && <SyncNote />}>
      <HistoryList detail={data.detail!} now={data.now} nameOf={data.nameOf} href={data.isManager ? (period) => `/kameti/${kameti.id}/payments?turn=${period.periodIndex}` : undefined} />
    </KametiFrame>
  )
}
