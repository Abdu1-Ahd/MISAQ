import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Pencil, Play, Plus, Trash2, UserPlus } from 'lucide-react'
import { Badge, BarButton, ButtonLink, ConfirmDialog, useToast } from '../../components'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { gate } from '../kameti-shared/gate'
import { formatDayMonth, useKameti } from '../kameti-shared/useKameti'
import { personIn } from '../dashboard/homeModel'
import { BigCircle, KametiFrame, SheetSeat, SyncNote } from './KametiFrame'
import { Roll } from '../../components/ui/Roll'
import { PersonRow } from './people'
import { useOpenPerson } from './useOpenPerson'
import { PersonView } from './PersonView'
import { OPEN_FRONT, frontOf, turnWords } from './managerModel'
import type { Kameti } from '../../types/kameti'

/** Before the start, the circle filling up (Figma M6). After it, each person's turn and how they stand (M9). */
export default function MembersScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const desktop = useIsDesktop()
  const navigate = useNavigate()
  const open = useOpenPerson(id!)
  const [params, setParams] = useSearchParams()
  // "+N" lists everyone, since the circle cannot hold a large group.
  const [everyone, setEveryone] = useState(false)
  // Straight after Create (Figma C4).
  const ready = Boolean((useLocation().state as { ready?: boolean } | null)?.ready)

  const blocked = gate(data)
  if (blocked) return blocked
  const detail = data.detail!
  const { kameti } = detail
  const person = params.get('person')
  if (person) return <PersonView data={data} person={person} />
  const base = `/kameti/${kameti.id}`
  const started = kameti.status !== 'processing'
  const home = data.isManager ? (started ? (desktop ? '/dashboard' : `${base}/manager`) : '/dashboard') : `${base}/contributor`
  const joined = kameti.memberOrder.length

  if (started) {
    return (
      <KametiFrame data={data} tab={data.isManager ? 'members' : undefined} title="Members" subtitle={`${joined} people, ${data.timeline.length} turns`} back={home} footer={<SyncNote />}>
        <ul>
          {kameti.memberOrder.map((member, index) => {
            const who = personIn(detail, member, data.uid!, data.now)
            const turn = data.timeline[index]
            const status = data.period?.payments[member]?.status
            return (
              <PersonRow
                key={member}
                face={member}
                state={who.state}
                picture={who.picture}
                name={who.name}
                line={turn && `Turn ${formatDayMonth(turn.startDate)}`}
                onOpen={data.isManager ? () => open(member) : undefined}
              >
                {data.period?.turnHolderUid === member ? (
                  <Badge tone="pending">This turn</Badge>
                ) : (
                  status && <Badge tone={status === 'paid' ? 'paid' : 'pending'}>{status === 'paid' ? 'Paid' : 'Due'}</Badge>
                )}
              </PersonRow>
            )
          })}
        </ul>
      </KametiFrame>
    )
  }

  const openSeats = Math.max(0, kameti.memberCap - joined)
  const front = openSeats ? OPEN_FRONT : frontOf(detail, data.uid!, data.period)
  // Already running on paper: everyone must join before the turns are set, or the dates and pot would change.
  const running = Boolean(kameti.firstTurnDate)
  const justMade = ready && openSeats > 0
  const canSetUp = running ? !openSeats && joined >= 2 : joined >= 2
  return (
    <KametiFrame
      data={data}
      title={justMade ? `${kameti.name} is ready` : kameti.name}
      subtitle={justMade ? (kameti.memberIds.includes(data.uid! as never) ? 'You have the first seat.' : 'Invite your members.') : turnWords(detail, undefined, data.uid!, data.now).month}
      back="/dashboard"
      actions={
        data.isManager && (
          <>
            <Link to={`${base}/edit`} aria-label="Edit details" className="touch-target inline-flex items-center justify-center rounded-full">
              <Pencil className="size-6" />
            </Link>
            <DeleteKameti kameti={kameti} />
          </>
        )
      }
      circle={<BigCircle data={data} front={front} onMore={() => setEveryone(true)} />}
      socket={
        openSeats ? (
          <button type="button" disabled={!data.isManager} onClick={() => navigate(`${base}/invite`)} aria-label="Invite someone to an open seat" className="flex size-15 items-center justify-center rounded-full border-3 border-dashed border-primary bg-primary-tint text-primary">
            <Plus className="size-6" />
          </button>
        ) : (
          <SheetSeat detail={detail} id={front} data={data} />
        )
      }
      footer={
        data.isManager && (
          <>
            <SyncNote />
            {openSeats > 0 && (
              <ButtonLink to={`${base}/invite`} className="w-full">
                <UserPlus className="size-5" /> <Roll>{`Invite ${openSeats}`}</Roll>
              </ButtonLink>
            )}
            {justMade && (
              <ButtonLink to="/dashboard" variant="ghost" className="w-full">
                Later
              </ButtonLink>
            )}
            {canSetUp && !justMade && (
              <ButtonLink to={`${base}/start`} variant={openSeats ? 'secondary-outline' : 'primary'} className={openSeats ? 'w-full bg-primary-tint' : 'w-full'}>
                <Play className="size-5" /> <Roll>{running ? 'Set the turns' : openSeats ? `Start with ${joined}` : 'Start'}</Roll>
              </ButtonLink>
            )}
          </>
        )
      }
    >
      <p className="text-center text-xl font-extrabold"><Roll>{openSeats ? `${openSeats} ${openSeats === 1 ? 'seat is' : 'seats are'} open` : `All ${joined} joined`}</Roll></p>
      {everyone && (
        <ul>
          {kameti.memberOrder.map((member) => {
            const who = personIn(detail, member, data.uid!, data.now)
            return <PersonRow key={member} face={member} state={who.state} picture={who.picture} name={who.name} onOpen={data.isManager ? () => setParams({ person: member }) : undefined} />
          })}
        </ul>
      )}
    </KametiFrame>
  )
}

/** Lobby only (PRD F-40: delete only while collecting people). */
function DeleteKameti({ kameti }: { kameti: Kameti }) {
  const navigate = useNavigate()
  const showToast = useToast()
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const count = kameti.memberOrder.length

  async function deleteKameti() {
    setDeleting(true)
    try {
      await kametiRepository.remove(kameti.id)
      showToast({ message: `${kameti.name} deleted`, tone: 'info' })
      navigate('/dashboard', { replace: true })
    } catch {
      setDeleting(false)
      setOpen(false)
      showToast({ message: 'Not saved. Try again.', tone: 'error' })
    }
  }

  return (
    <>
      <BarButton label="Delete Kameti" onClick={() => setOpen(true)}>
        <Trash2 />
      </BarButton>
      <ConfirmDialog
        open={open}
        title={`Delete ${kameti.name}?`}
        message={`It goes away for all ${count} ${count === 1 ? 'member' : 'members'}. You can’t undo this.`}
        confirmLabel="Delete"
        cancelLabel="Keep it"
        danger
        loading={deleting}
        onConfirm={() => void deleteKameti()}
        onCancel={() => setOpen(false)}
      />
    </>
  )
}
