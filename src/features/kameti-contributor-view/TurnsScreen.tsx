import { useLocation, useParams } from 'react-router-dom'
import { ButtonLink } from '../../components'
import { Circle } from '../../components/circle/Circle'
import { Roll } from '../../components/ui/Roll'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { Seat } from '../../components/circle/Seat'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { circleOf, headline, personIn } from '../dashboard/homeModel'
import { TurnRows } from './TurnRows'
import { gate } from '../kameti-shared/gate'
import { useKameti } from '../kameti-shared/useKameti'

/** All turns (Figma V2): one row per person with their date; a tap opens that person. */
export default function TurnsScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const desktop = useIsDesktop()
  const from = (useLocation().state as { from?: string } | null)?.from
  const blocked = gate(data)
  if (blocked) return blocked
  const detail = data.detail!
  const { kameti } = detail
  const uid = data.uid!
  const words = headline(detail, uid, data.now)
  const me = personIn(detail, uid, uid, data.now)
  // Before Start there are no turns yet, only the people who have joined.
  const waiting = kameti.status === 'processing'

  return (
    <CircleScreen
      scope={kameti.id}
      back={from ?? `/kameti/${kameti.id}/${data.isManager ? 'manager' : 'contributor'}`}
      title={kameti.name}
      subtitle={waiting ? 'Who has joined' : 'All turns'}
      circleClassName="h-36 flex-none lg:h-auto lg:flex-1"
      socket={desktop && <Seat face={uid} state="member" size={72} picture={me.picture} name={me.name} />}
      footer={!waiting && <ButtonLink to={`/kameti/${kameti.id}/history`} variant="tonal" className="w-full">History</ButtonLink>}
      circle={
        desktop && (
          <Circle wide seats={circleOf(detail, uid, uid, data.now)}>
            <p className="text-[min(2.25rem,12vw)] leading-tight font-extrabold lg:text-4xl"><Roll id={`turns:${data.detail!.kameti.id}:big`}>{words.big}</Roll></p>
            <p className="text-[min(1rem,5.5vw)] leading-snug lg:text-base"><Roll id={`turns:${data.detail!.kameti.id}:small`}>{words.small}</Roll></p>
          </Circle>
        )
      }
    >
      <TurnRows detail={detail} uid={uid} now={data.now} to={(person) => `/dashboard?kameti=${kameti.id}&person=${person}`} />
    </CircleScreen>
  )
}
