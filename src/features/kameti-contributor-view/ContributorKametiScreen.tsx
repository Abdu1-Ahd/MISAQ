import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, Users } from 'lucide-react'
import { ButtonLink } from '../../components'
import { Seat } from '../../components/circle/Seat'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { nameIn, personIn } from '../dashboard/homeModel'
import { gate } from '../kameti-shared/gate'
import { useKameti } from '../kameti-shared/useKameti'
import { BigCircle, KametiFrame, type KametiData } from '../kameti-manager-view/KametiFrame'
import { Roll } from '../../components/ui/Roll'
import { frontOf } from '../kameti-manager-view/managerModel'
import { PersonView } from '../kameti-manager-view/PersonView'
import { memberWords, type MemberWords } from './memberModel'
import { TurnRows } from './TurnRows'

/** A Kameti as a member opens it (Figma T0-T4, W2): when my money comes, and whether I have paid. Read-only. */
export default function ContributorKametiScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const desktop = useIsDesktop()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const justJoined = !!(useLocation().state as { joined?: boolean } | null)?.joined

  const blocked = gate(data)
  if (blocked) return blocked
  const detail = data.detail!
  const { kameti } = detail
  const uid = data.uid!
  const person = params.get('person')
  if (person) return <PersonView data={data} person={person} />

  const words = memberWords(detail, uid, data.now, justJoined)
  const waiting = kameti.status === 'processing'
  const turns = `/kameti/${kameti.id}/turns`

  return (
    <KametiFrame
      data={data}
      title={desktop ? words.heading : words.title}
      subtitle={desktop ? words.line : words.subtitle}
      back="/dashboard"
      circle={<BigCircle data={data} front={frontOf(detail, uid, data.period)} middle={words} onMore={() => navigate(turns)} />}
      footer={
        !desktop &&
        (waiting ? (
          <ButtonLink to="/dashboard" className="w-full">Go home</ButtonLink>
        ) : (
          <ButtonLink to={turns} variant="tonal" className="w-full">
            <Users className="size-5" /> All turns
          </ButtonLink>
        ))
      }
    >
      {!desktop && !words.payFirst && (
        <div className="text-center">
          <h2 className="text-xl font-extrabold">{words.heading}</h2>
          {words.line && <p className="text-base text-ink-muted">{words.line}</p>}
        </div>
      )}
      {words.payment && <Payment data={data} payment={words.payment} />}
      {desktop && !waiting && (
        <>
          <TurnRows detail={detail} uid={uid} now={data.now} to={(member) => `?person=${member}`} />
          <ButtonLink to={`/kameti/${kameti.id}/history`} variant="tonal" className="w-full">History</ButtonLink>
        </>
      )}
    </KametiFrame>
  )
}

/** Paid: who recorded it. Not paid: what to hand over, and where it goes. */
function Payment({ data, payment }: { data: KametiData; payment: NonNullable<MemberWords['payment']> }) {
  const detail = data.detail!
  if (payment.paid) {
    return (
      <section aria-label="Your payment" className="flex items-center justify-between gap-3 rounded-2xl bg-success-light p-3">
        <div className="min-w-0">
          <p className="text-base font-bold">{payment.label}</p>
          <p className="text-base text-ink-muted">{payment.by}</p>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-base font-bold text-success-dark">
          <Check aria-hidden className="size-4" strokeWidth={3} /> Paid
        </span>
      </section>
    )
  }
  const uid = data.uid!
  const steps = [
    { id: uid, does: 'pay' },
    { id: payment.holder, does: 'holds' },
    { id: payment.gets, does: 'gets' },
  ].map((step) => {
    const who = personIn(detail, step.id, uid, data.now)
    const name = nameIn(detail, step.id, uid)
    // "You hold", "Bilal holds".
    return { ...step, name, picture: who.picture, does: name === 'You' ? step.does.replace(/s$/, '') : step.does === 'pay' ? 'pays' : step.does }
  })
  return (
    <section aria-label="Your payment" className="flex flex-col items-center gap-3 text-center">
      <div>
        <h2 className="text-xl font-extrabold"><Roll>{`Pay ${payment.amount}`}</Roll></h2>
        <p className="text-base font-bold text-amber-dark">{payment.late}</p>
      </div>
      <ul className="flex items-start justify-center gap-2">
        {steps.map((step, index) => (
          <li key={index} className="flex items-start gap-2">
            {index > 0 && <ArrowRight aria-hidden className="mt-3.5 size-5 shrink-0 text-ink-muted" />}
            <span className="flex w-18 flex-col items-center">
              <Seat state={index === 0 ? 'due' : 'member'} size={48} picture={step.picture} name={step.name} />
              <span className="w-full text-base wrap-anywhere">
                {step.name}
                <br />
                {step.does}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
