import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Button, ButtonLink, InlineError, LoadingState, StatusScreen } from '../../components'
import { Circle } from '../../components/circle/Circle'
import { Roll } from '../../components/ui/Roll'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { Seat } from '../../components/circle/Seat'
import { fetchInvite, joinInvite, type OpenedInvite } from '../../core/repository/inviteService'
import { userRepository } from '../../core/repository/userRepository'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { toAppError } from '../../core/errors/errorMapping'
import type { AppErrorCode } from '../../core/errors/AppError'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { useNow } from '../../hooks/useNow'
import { circleOf, nameIn, longDay } from '../dashboard/homeModel'
import { eachText } from '../kameti-contributor-view/memberModel'
import { useAuthStore } from '../auth/authStore'
import { parseInviteCode } from './inviteCode'
import type { Kameti } from '../../types/kameti'
import type { UserId } from '../../types/common'

// Our own validation messages are written for people; Firebase's are not.
function joinFailure(code: AppErrorCode, message: string): string {
  if (code === 'offline') return 'No internet. Connect and try again.'
  if (code === 'validation') return message
  if (code === 'permission-denied') return 'This invite no longer works. Ask the manager for a new link.'
  return 'Could not join. Try again.'
}

/** Everyone who has joined, and the open seats but mine. */
function InviteCircle({ kameti, uid }: { kameti: Kameti; uid: string }) {
  const desktop = useIsDesktop()
  const now = useNow()
  const seats = circleOf({ kameti, periods: [], users: {} }, '', uid, now)
  const full = kameti.memberIds.length >= kameti.memberCap
  return (
    <Circle wide={desktop} seats={full ? seats : seats.slice(0, -1)}>
      <p className="text-[min(2.25rem,12vw)] leading-tight font-extrabold lg:text-4xl"><Roll id={`join:${kameti.id}`}>{`${kameti.memberIds.length}/${kameti.memberCap}`}</Roll></p>
      <p className="text-[min(1rem,5.5vw)] leading-snug lg:text-base">joined</p>
    </Circle>
  )
}

const another = (home: ReactNode) => (
  <div className="flex flex-col gap-2">
    <ButtonLink to="/join?with=code" className="w-full">Enter another code</ButtonLink>
    {home}
  </div>
)

/** An invite opened (/join/:id, Figma J3, J6-J9, W5): see the seat, then Join or Decline. */
export default function JoinKametiScreen() {
  const params = useParams()
  // A code typed into the address bar may be in small letters or have a dash.
  const id = params.id && (parseInviteCode(params.id) ?? params.id)
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const navigate = useNavigate()
  const [attempt, setAttempt] = useState(0)
  // `key` marks which link (and try) the result belongs to, so an old answer never shows under a new one.
  const [state, setState] = useState<{ key?: string; result?: OpenedInvite; failed?: boolean }>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const key = `${id} ${attempt}`

  useEffect(() => {
    if (!id || !uid) return
    fetchInvite(id, uid).then(
      (result) => setState({ key, result }),
      () => setState({ key, failed: true }),
    )
  }, [id, uid, key])

  const home = <ButtonLink to="/dashboard" variant="tonal" className="w-full">Go home</ButtonLink>
  if (state.key !== key) return <LoadingState />
  if (state.failed) {
    return (
      <StatusScreen
        title={navigator.onLine ? 'Can’t open the invite' : 'You’re offline'}
        message="Connect to the internet to open this invite."
        action={
          <div className="flex flex-col gap-2">
            <Button className="w-full" onClick={() => setAttempt(attempt + 1)}>Try again</Button>
            {home}
          </div>
        }
      />
    )
  }
  const started = <StatusScreen title="This Kameti has already started" message="New people can’t join now. Ask the manager about the next one." action={another(home)} />
  const kameti = state.result
  if (kameti === 'started') return started
  if (!kameti) return <StatusScreen title="This invite doesn’t work any more" message="It may have expired or been turned off. Ask the manager for a new link." action={another(home)} />
  const isManager = kameti.managerId === uid
  if (isManager || (uid && kameti.memberIds.includes(uid))) return <Navigate to={`/kameti/${kameti.id}/${isManager ? 'manager' : 'contributor'}`} replace />
  if (kameti.status !== 'processing') return started

  const manager = nameIn({ kameti, periods: [], users: {} }, kameti.managerId, uid!)
  if (kameti.memberIds.length >= kameti.memberCap) {
    return <StatusScreen title="Every seat is taken" message={`Ask ${manager} if a seat opens up.`} action={another(home)} circle={<InviteCircle kameti={kameti} uid={uid!} />} />
  }

  async function join() {
    if (!kameti || kameti === 'started' || !uid) return
    setSaving(true)
    setError(null)
    try {
      const profile = await userRepository.getById(uid)
      await joinInvite(kameti, uid, profile?.displayName ?? 'Member')
      // The screen said the Kameti sees my number; accounts from before that was asked now agree to it.
      if (profile?.phone && !profile.phoneShared) await userRepository.save({ ...profile, phoneShared: true, updatedAt: new Date().toISOString() })
      navigate(`/kameti/${kameti.id}/contributor`, { replace: true, state: { joined: true } })
    } catch (err) {
      const { code, message } = toAppError(err)
      // A refusal does not say why, but the Kameti does: someone else may just have taken the last place.
      const latest = code === 'permission-denied' ? await fetchInvite(id!, uid).catch(() => undefined) : undefined
      if (latest) setState({ key, result: latest })
      setError(joinFailure(code, message))
      setSaving(false)
    }
  }

  const each = `${formatCurrency(kameti.amount)} ${eachText(kameti)}`
  const unit = kameti.frequencyUnit.slice(0, -1)
  const length = kameti.frequencyValue === 1 ? `for ${kameti.memberCap} ${unit}s` : `, ${kameti.memberCap} times`

  return (
    <CircleScreen
      back="/dashboard"
      title={kameti.name}
      subtitle={`${manager} invited you.`}
      circle={<InviteCircle kameti={kameti} uid={uid!} />}
      socket={<Seat state="open" size={60} />}
    >
      <div className="flex flex-col gap-1 pb-2 text-center">
        <h2 className="text-xl font-extrabold">This seat is yours</h2>
        <p className="text-base text-ink-muted">{`${each}${length.startsWith(',') ? '' : ' '}${length}`}</p>
        {kameti.firstTurnDate && <p className="text-base text-ink-muted">Started on {longDay.format(new Date(kameti.firstTurnDate))}</p>}
        <p className="text-base font-bold text-primary">
          With all {kameti.memberCap} people, you get {formatCurrency(kameti.amount * kameti.memberCap)} on your turn.
        </p>
        <p className="text-base text-ink-muted">Only people in your Kameti see your number</p>
      </div>
      {error && <InlineError message={error} />}
      <Button className="w-full" loading={saving} onClick={() => void join()}>
        Join
      </Button>
      <ButtonLink to="/dashboard" variant="ghost" className="mb-2 w-full">Decline</ButtonLink>
    </CircleScreen>
  )
}
