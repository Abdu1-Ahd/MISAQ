import { useParams } from 'react-router-dom'
import { Screen, usePane } from '../../components'
import { ManagerTabs } from './managerPane'
import { HistoryList } from '../kameti-shared/HistoryList'
import { gate } from '../kameti-shared/gate'
import { useKameti } from '../kameti-shared/useKameti'

/** S-15 Payment history: every turn so far, newest first; open one to see who paid, or go on to record a late payment. */
export default function HistoryScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const pane = usePane()
  const blocked = gate(data, true)
  if (blocked) return blocked
  const { kameti, periods } = data.detail!

  return (
    <Screen
      title={pane ? kameti.name : 'History'}
      back={`/kameti/${kameti.id}/manager`}
      tabs={<ManagerTabs kameti={kameti} />}
    >
      <HistoryList kameti={kameti} periods={periods} now={data.now} nameOf={data.nameOf} href={(period) => `/kameti/${kameti.id}/payments?turn=${period.periodIndex}`} />
    </Screen>
  )
}
