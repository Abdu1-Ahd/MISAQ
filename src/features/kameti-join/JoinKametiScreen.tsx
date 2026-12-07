import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Button, InlineError, ProgressBar, Screen, StatusScreen, Wordmark, usePane } from '../../components'
import { fetchInvite, joinInvite } from '../../core/repository/inviteService'
import { userRepository } from '../../core/repository/userRepository'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { toAppError } from '../../core/errors/errorMapping'
import { LoadingScreen } from '../kameti-shared/gate'
import { frequencyLabel } from '../kameti-shared/useKameti'
import { useAuthStore } from '../auth/authStore'
import type { Kameti } from '../../types/kameti'
import type { UserId } from '../../types/common'

/** S-08 Join from an invite link (/join/:id): see the terms, then Join or Decline (task T1). */
export default function JoinKametiScreen() {
  const { id } = useParams()
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const navigate = useNavigate()
  const pane = usePane()
  const [state, setState] = useState<{ loading: boolean; kameti?: Kameti; offline?: boolean }>({ loading: true })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    fetchInvite(id).then(
      (kameti) => setState({ loading: false, kameti }),
      () => setState({ loading: false, offline: true }),
    )
  }, [id])

  const back = (
    <Link to="/dashboard" className="contents">
      <Button className="w-full" tabIndex={-1}>Back</Button>
    </Link>
  )
  if (state.loading) return <LoadingScreen />
  if (state.offline) return <StatusScreen title="Can't open the invite" message="Check your internet connection and try again." action={back} />
  const { kameti } = state
  if (!kameti) {
    return (
      <StatusScreen
        title="Invite not found"
        message="Check the code, or ask the Manager for a new link."
        action={
          <div className="flex flex-col gap-2">
            <Link to="/join" className="contents">
              <Button className="w-full" tabIndex={-1}>Enter another code</Button>
            </Link>
            {back}
          </div>
        }
      />
    )
  }
  const isManager = kameti.managerId === uid
  if (isManager || (uid && kameti.memberIds.includes(uid))) return <Navigate to={`/kameti/${kameti.id}/${isManager ? 'manager' : 'contributor'}`} replace />
  if (kameti.status !== 'processing') return <StatusScreen title="Already started" message="This Kameti has already started. Ask the Manager." action={back} />

  const joined = kameti.memberIds.length
  const full = joined >= kameti.memberCap

  async function join() {
    if (!kameti || !uid) return
    setSaving(true)
    setError(null)
    try {
      const profile = await userRepository.getById(uid)
      await joinInvite(kameti, uid, profile?.displayName ?? 'Member')
      navigate(`/kameti/${kameti.id}/contributor`, { replace: true })
    } catch (err) {
      const code = toAppError(err).code
      setError(code === 'offline' ? 'No internet. Connect and try again.' : (toAppError(err).message || 'Could not join. Try again.'))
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
    <Link to="/dashboard" className="contents">
      <Button variant="ghost" className="w-full" tabIndex={-1}>Decline</Button>
    </Link>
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
