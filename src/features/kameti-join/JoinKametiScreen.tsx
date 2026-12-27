import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Button, InlineError, LoadingState, ProgressBar, Screen, StatusScreen, Wordmark, usePane, ButtonLink } from '../../components'
import { fetchInvite, joinInvite, type OpenedInvite } from '../../core/repository/inviteService'
import { userRepository } from '../../core/repository/userRepository'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { toAppError } from '../../core/errors/errorMapping'
import type { AppErrorCode } from '../../core/errors/AppError'
import { frequencyLabel } from '../kameti-shared/useKameti'
import { useAuthStore } from '../auth/authStore'
import { parseInviteCode } from './inviteCode'
import type { UserId } from '../../types/common'

// Our own validation messages are written for people; Firebase's are not.
function joinFailure(code: AppErrorCode, message: string): string {
  if (code === 'offline') return 'No internet. Connect and try again.'
  if (code === 'validation') return message
  if (code === 'permission-denied') return 'This invite no longer works. Ask the Manager for a new link.'
  return 'Could not join. Try again.'
}

/** S-08 Join from an invite link (/join/:id): see the terms, then Join or Decline (task T1). */
export default function JoinKametiScreen() {
  const params = useParams()
  // A code typed into the address bar may be in small letters or have a dash.
  const id = params.id && (parseInviteCode(params.id) ?? params.id)
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const navigate = useNavigate()
  const pane = usePane()
  // `token` marks which link the result belongs to, so the previous invite never shows under a new one.
  const [state, setState] = useState<{ token?: string; result?: OpenedInvite; offline?: boolean }>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id || !uid) return
    fetchInvite(id, uid).then(
      (result) => setState({ token: id, result }),
      () => setState({ token: id, offline: true }),
    )
  }, [id, uid])

  const back = (
    <ButtonLink to="/dashboard" className="w-full">Back</ButtonLink>
  )
  if (state.token !== id) return <LoadingState />
  if (state.offline) return <StatusScreen title="Can't open the invite" message="Check your internet connection and try again." action={back} />
  const started = <StatusScreen title="Already started" message="This Kameti has already started. Ask the Manager." action={back} />
  const kameti = state.result
  if (kameti === 'started') return started
  if (!kameti) {
    return (
      <StatusScreen
        title="Invite not found"
        message="The link may have expired or been turned off. Ask the Manager for a new one."
        action={
          <div className="flex flex-col gap-2">
            <ButtonLink to="/join" className="w-full">Enter another code</ButtonLink>
            {back}
          </div>
        }
      />
    )
  }
  const isManager = kameti.managerId === uid
  if (isManager || (uid && kameti.memberIds.includes(uid))) return <Navigate to={`/kameti/${kameti.id}/${isManager ? 'manager' : 'contributor'}`} replace />
  if (kameti.status !== 'processing') return started

  const joined = kameti.memberIds.length
  const full = joined >= kameti.memberCap

  async function join() {
    if (!kameti || kameti === 'started' || !uid) return
    setSaving(true)
    setError(null)
    try {
      const profile = await userRepository.getById(uid)
      await joinInvite(kameti, uid, profile?.displayName ?? 'Member')
      navigate(`/kameti/${kameti.id}/contributor`, { replace: true })
    } catch (err) {
      const { code, message } = toAppError(err)
      // A refusal does not say why, but the Kameti does: someone else may just have taken the last place.
      const latest = code === 'permission-denied' ? await fetchInvite(id!, uid).catch(() => undefined) : undefined
      if (latest) setState({ token: id, result: latest })
      const taken = typeof latest === 'object' && latest.memberIds.length >= latest.memberCap
      setError(taken ? 'This Kameti is full.' : joinFailure(code, message))
      setSaving(false)
    }
  }

  const chip = 'tnum rounded-full border border-border-subtle bg-card px-4 py-2.5 text-base font-medium text-ink'
  const managerName = kameti.memberNames?.[kameti.managerId]

  const joinButton = (
    <Button className="w-full" loading={saving} disabled={full} onClick={() => void join()}>
      {full ? 'Kameti is full' : 'Join'}
    </Button>
  )
  const declineButton = (
    <ButtonLink to="/dashboard" variant="ghost" className="w-full">Decline</ButtonLink>
  )

  return (
    <Screen
      title={pane ? kameti.name : undefined}
      header={
        pane ? undefined : (
          <header className="px-4 pt-6 pb-2">
            <Wordmark />
          </header>
        )
      }
      footer={
        <>
          {error && <InlineError message={error} />}
          {pane ? (
            <div className="grid grid-cols-2 gap-3">
              {declineButton}
              {joinButton}
            </div>
          ) : (
            <>
              {joinButton}
              {declineButton}
            </>
          )}
        </>
      }
    >
      {!pane && <h1 className="pt-2 text-2xl font-bold text-ink">{kameti.name}</h1>}
      <div className="flex flex-wrap gap-2">
        <span className={chip}>{formatCurrency(kameti.amount)}</span>
        <span className={chip}>{frequencyLabel(kameti)}</span>
        <span className={chip}>
          {joined}/{kameti.memberCap}
        </span>
      </div>
      <ProgressBar value={joined} max={kameti.memberCap} className="w-3/4" />
      {managerName && <p className="text-base text-ink-muted">Managed by {managerName}</p>}
    </Screen>
  )
}
