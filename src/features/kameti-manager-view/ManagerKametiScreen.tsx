import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronRight, MoreHorizontal, Users } from 'lucide-react'
import { BarButton, BottomSheet } from '../../components'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { gate } from '../kameti-shared/gate'
import { isFinished, useKameti } from '../kameti-shared/useKameti'
import { PersonView } from './PersonView'
import { BigCircle, KametiFrame, SheetSeat, SyncNote } from './KametiFrame'
import { Roll } from '../../components/ui/Roll'
import { PaymentRows, Remind } from './people'
import { useOpenPerson } from './useOpenPerson'
import { frontOf, turnWords } from './managerModel'

/** One Kameti as its organiser opens it (Figma M1-M4): who still has to pay, and Got it. Computers open the Payments tab. */
export default function ManagerKametiScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const desktop = useIsDesktop()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const open = useOpenPerson(id!)
  const [menuOpen, setMenuOpen] = useState(false)

  const blocked = gate(data, true)
  if (blocked) return blocked
  const detail = data.detail!
  const { kameti } = detail
  const base = `/kameti/${kameti.id}`
  const person = params.get('person')
  if (person) return <PersonView data={data} person={person} />
  if (kameti.status === 'processing') return <Navigate to={`${base}/members`} replace />
  if (desktop) return <Navigate to={`${base}/payments`} replace />

  const words = turnWords(detail, data.period, data.uid!, data.now)
  const front = frontOf(detail, data.uid!, data.period)
  const menu = [
    { label: 'Members and turns', to: `${base}/members` },
    { label: 'Show payments as a list', to: `${base}/payments` },
    { label: 'History', to: `${base}/history` },
    { label: 'Edit details', to: `${base}/edit` },
  ]

  return (
    <KametiFrame
      data={data}
      title={kameti.name}
      subtitle={words.month}
      back="/dashboard"
      actions={
        <BarButton label="More options" onClick={() => setMenuOpen(true)}>
          <MoreHorizontal />
        </BarButton>
      }
      circle={<BigCircle data={data} front={front} onMore={() => navigate(`${base}/payments`)} />}
      socket={<SheetSeat detail={detail} id={front} data={data} />}
    >
      <div className="text-center">
        <p className="tnum text-2xl font-extrabold"><Roll id={`amount:${detail.kameti.id}`}>{words.amount}</Roll></p>
        <p className="flex items-center justify-center gap-2 text-base text-ink-muted">
          <CalendarDays className="size-5 shrink-0" /> {words.who}
        </p>
      </div>
      {isFinished(kameti, data.now) && <p className="text-center text-base text-ink-muted">All turns are done. This Kameti is in the Archive.</p>}
      {data.period && <PaymentRows detail={detail} period={data.period} uid={data.uid!} now={data.now} limit={2} onOpen={open} />}
      <SyncNote />
      {data.period && <Remind detail={detail} period={data.period} now={data.now} />}
      <Link to={`${base}/payments`} className="touch-target flex items-center justify-center gap-2 rounded-button text-base font-bold text-primary">
        <Users className="size-5" /> <Roll>{`All ${kameti.memberOrder.length}`}</Roll>
      </Link>

      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title={kameti.name}>
        <nav className="flex flex-col">
          {menu.map((entry) => (
            <Link key={entry.to} to={entry.to} className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-border-subtle text-base font-bold text-ink last:border-b-0">
              {entry.label}
              <ChevronRight className="size-5 shrink-0 text-primary" />
            </Link>
          ))}
        </nav>
      </BottomSheet>
    </KametiFrame>
  )
}
