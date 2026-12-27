import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { gate } from '../kameti-shared/gate'
import { turnLabel, useKameti } from '../kameti-shared/useKameti'
import { nameIn } from '../dashboard/homeModel'
import { KametiFrame, SyncNote } from './KametiFrame'
import { PaymentRows, Remind } from './people'
import { useOpenPerson } from './useOpenPerson'
import { paymentList } from './managerModel'
import { PersonView } from './PersonView'

/** Everyone in one turn (Figma M5, V1): those still to pay first, each with Got it. */
export default function PaymentsScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const desktop = useIsDesktop()
  const open = useOpenPerson(id!)
  const [params] = useSearchParams()

  const blocked = gate(data, true)
  if (blocked) return blocked
  const detail = data.detail!
  const { kameti, periods } = detail
  const person = params.get('person')
  if (person) return <PersonView data={data} person={person} />
  if (kameti.status === 'processing') return <Navigate to={`/kameti/${kameti.id}/members`} replace />

  // `?turn=` opens an earlier turn from History, to record a late payment.
  const turn = params.get('turn')
  const earlier = periods.find((entry) => String(entry.periodIndex) === turn && Date.parse(entry.startDate) <= data.now.getTime())
  const period = earlier ?? data.period
  const past = !!period && period.id !== data.period?.id
  const count = period && paymentList(detail, period, data.now)

  return (
    <KametiFrame
      data={data}
      tab="payments"
      title={period ? turnLabel(kameti, period.startDate) : 'Payments'}
      subtitle={count ? `${count.paid} of ${count.total} paid` : 'Not started yet'}
      back={past ? `/kameti/${kameti.id}/history` : desktop ? '/dashboard' : `/kameti/${kameti.id}/manager`}
      footer={
        <>
          <SyncNote />
          {period && !past && <Remind detail={detail} period={period} now={data.now} />}
        </>
      }
    >
      {past && (
        <p className="rounded-xl bg-mint-subtle px-4 py-3 text-center text-base font-semibold">
          Earlier turn: {turnLabel(kameti, period.startDate)} · {nameIn(detail, period.turnHolderUid, data.uid!)}
        </p>
      )}
      {period ? (
        <PaymentRows detail={detail} period={period} uid={data.uid!} now={data.now} withPaid onOpen={past ? undefined : open} />
      ) : (
        <p className="py-10 text-center text-base text-ink-muted">Payments open when the first turn starts.</p>
      )}
    </KametiFrame>
  )
}
