import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Pencil, UserMinus } from 'lucide-react'
import { Badge, BarButton, Button, ConfirmDialog, InlineError, NumberCircle, ProgressBar, Screen, usePane, ButtonLink } from '../../components'
import { DeleteKametiButton, ManagerTabs } from './managerPane'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { gate } from '../kameti-shared/gate'
import { formatDayMonth, useKameti } from '../kameti-shared/useKameti'
import { InviteSheet } from './InviteSheet'
import type { UserId } from '../../types/common'

/** S-05 Members lobby while collecting members; S-17 Members roster with payment status once started. */
export default function MembersScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const pane = usePane()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [removing, setRemoving] = useState<UserId | null>(null)
  const [error, setError] = useState<string | null>(null)

  const blocked = gate(data)
  if (blocked) return blocked
  const { kameti } = data.detail!
  const home = data.isManager ? (kameti.status === 'processing' ? '/dashboard' : `/kameti/${kameti.id}/manager`) : `/kameti/${kameti.id}/contributor`

  const title = pane ? kameti.name : 'Members'
  const started = kameti.status !== 'processing'
  const joined = kameti.memberOrder.length
  const open = kameti.memberCap - joined
  const full = open <= 0
  // After Start only someone still waiting for their turn can leave, and two members must remain (PRD F-18).
  const waiting = new Set(data.timeline.filter((turn) => turn.state === 'upcoming').map((turn) => turn.userId))
  const canRemove = (member: UserId) => data.isManager && member !== kameti.managerId && (!started || (kameti.status === 'active' && joined > 2 && waiting.has(member)))

  async function remove() {
    if (!removing) return
    setError(null)
    try {
      const keep = (members: UserId[]) => members.filter((member) => member !== removing)
      // Once started, the name stays so past records still say who it was, and the turn list closes up.
      const memberNames = started ? kameti.memberNames : Object.fromEntries(Object.entries(kameti.memberNames ?? {}).filter(([member]) => member !== removing))
      const next = { ...kameti, memberIds: keep(kameti.memberIds), memberOrder: keep(kameti.memberOrder), memberNames, updatedAt: new Date().toISOString(), version: kameti.version + 1 }
      await kametiRepository.saveWithSync(started ? { ...next, memberCap: next.memberOrder.length } : next, 'updateKameti', { [removing]: null })
    } catch {
      setError('Not saved. Try again.')
    }
    setRemoving(null)
  }

  const confirmRemove = (
    <ConfirmDialog
      open={removing !== null}
      title={`Remove ${removing ? data.nameOf(removing) : ''}?`}
      message={started ? 'Later turns move up. Past payments stay.' : 'Their spot opens again. The old invite link stops working.'}
      confirmLabel="Remove"
      danger
      onConfirm={() => void remove()}
      onCancel={() => setRemoving(null)}
    />
  )

  if (started) {
    return (
      <Screen
        title={title}
        back={home}
        tabs={data.isManager && <ManagerTabs kameti={kameti} />}
      >
        {error && <InlineError message={error} />}
        <ul className="flex flex-col gap-2">
          {kameti.memberOrder.map((member, index) => {
            const status = data.period?.payments[member]?.status
            const turn = data.timeline[index]
            return (
              <li key={member} className="flex min-h-16 items-center gap-3 rounded-2xl border border-border-subtle bg-card p-3">
                <span className="tnum flex size-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-mint-border bg-mint-subtle text-sm font-bold text-primary">{index + 1}</span>
                <span className="min-w-0 flex-1 text-base font-medium wrap-anywhere text-ink">
                  {data.nameOf(member)}
                  {turn && <span className="tnum block text-sm font-normal text-ink-muted">Turn {formatDayMonth(turn.startDate)}</span>}
                </span>
                {status && <Badge tone={status}>{status === 'paid' ? 'Paid' : 'Pending'}</Badge>}
                {canRemove(member) && (
                  <BarButton label={`Remove ${data.nameOf(member)}`} onClick={() => setRemoving(member)}>
                    <UserMinus />
                  </BarButton>
                )}
              </li>
            )
          })}
        </ul>
        {confirmRemove}
      </Screen>
    )
  }

  return (
    <Screen
      title={title}
      back={home}
      actions={
        data.isManager && (
          <>
            <Link to={`/kameti/${kameti.id}/edit`} aria-label="Edit details" className="touch-target inline-flex items-center justify-center rounded-full text-ink hover:bg-mint-subtle">
              <Pencil className="size-6" />
            </Link>
            <DeleteKametiButton kameti={kameti} />
          </>
        )
      }
      footer={
        data.isManager && (
          <>
            {error && <InlineError message={error} />}
            {full ? (
              <ButtonLink to={`/kameti/${kameti.id}/start`} className="w-full">Start</ButtonLink>
            ) : (
              <>
                <Button className="w-full" onClick={() => setInviteOpen(true)}>Invite</Button>
                {joined >= 2 && (
                  <ButtonLink to={`/kameti/${kameti.id}/start`} variant="ghost" className="w-full">Start with {joined} members</ButtonLink>
                )}
              </>
            )}
          </>
        )
      }
    >
      <div className="flex flex-col items-center gap-2 px-8">
        <p className="tnum text-2xl font-bold text-primary">
          {joined}/{kameti.memberCap}
        </p>
        <ProgressBar value={joined} max={kameti.memberCap} />
        <p className="text-base text-ink-muted">{full ? 'All spots filled' : `${open} spot${open === 1 ? '' : 's'} open`}</p>
      </div>
      {kameti.memberOrder.some(canRemove) && <p className="text-center text-sm text-ink-muted">Tap a name to remove.</p>}
      <div className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-4">
        {kameti.memberOrder.map((member, index) => {
          const name = data.nameOf(member)
          const removable = canRemove(member)
          return (
            <NumberCircle
              key={member}
              number={index + 1}
              name={name}
              tone={member === kameti.managerId ? 'self' : 'member'}
              onClick={removable ? () => setRemoving(member) : undefined}
              label={removable ? `Remove ${name}` : undefined}
            />
          )
        })}
        {Array.from({ length: Math.max(open, 0) }, (_, index) => (
          <NumberCircle key={`open-${index}`} name="Open" tone="open" onClick={data.isManager ? () => setInviteOpen(true) : undefined} label="Invite someone to this spot" />
        ))}
      </div>
      <InviteSheet kameti={kameti} open={inviteOpen} onClose={() => setInviteOpen(false)} />
      {confirmRemove}
    </Screen>
  )
}
