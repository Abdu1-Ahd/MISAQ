import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { Badge, Button, ConfirmDialog, InlineError, NumberCircle, ProgressBar, Screen, usePane } from '../../components'
import { DeleteKametiButton, ManagerTabs } from './managerPane'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { gate } from '../kameti-shared/gate'
import { useKameti } from '../kameti-shared/useKameti'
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
  if (kameti.status !== 'processing') {
    return (
      <Screen
        title={title}
        back={home}
        tabs={data.isManager && <ManagerTabs kameti={kameti} />}
      >
        <ul className="flex flex-col gap-2">
          {kameti.memberOrder.map((member, index) => {
            const status = data.period?.payments[member]?.status
            return (
              <li key={member} className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-card p-3">
                <span className="tnum flex size-9 items-center justify-center rounded-full border-[1.5px] border-mint-border bg-mint-subtle text-sm font-bold text-primary">{index + 1}</span>
                <span className="flex-1 text-base font-medium text-ink">{data.nameOf(member)}</span>
                {status && <Badge tone={status}>{status === 'paid' ? 'Paid' : 'Pending'}</Badge>}
              </li>
            )
          })}
        </ul>
      </Screen>
    )
  }

  const joined = kameti.memberOrder.length
  const open = kameti.memberCap - joined
  const full = open <= 0

  async function remove() {
    if (!removing) return
    setError(null)
    try {
      const keep = (members: UserId[]) => members.filter((member) => member !== removing)
      const memberNames = Object.fromEntries(Object.entries(kameti.memberNames ?? {}).filter(([member]) => member !== removing))
      await kametiRepository.saveWithSync({ ...kameti, memberIds: keep(kameti.memberIds), memberOrder: keep(kameti.memberOrder), memberNames, updatedAt: new Date().toISOString(), version: kameti.version + 1 }, 'updateKameti')
    } catch {
      setError('Not saved. Try again.')
    }
    setRemoving(null)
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
              <Link to={`/kameti/${kameti.id}/start`} className="contents">
                <Button className="w-full" tabIndex={-1}>Start</Button>
              </Link>
            ) : (
              <>
                <Button className="w-full" onClick={() => setInviteOpen(true)}>Invite</Button>
                {joined >= 2 && (
                  <Link to={`/kameti/${kameti.id}/start`} className="contents">
                    <Button variant="ghost" className="w-full" tabIndex={-1}>Start with {joined} members</Button>
                  </Link>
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
      <div className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-4">
        {kameti.memberOrder.map((member, index) => {
          const name = data.nameOf(member)
          const canRemove = data.isManager && member !== kameti.managerId
          return (
            <NumberCircle
              key={member}
              number={index + 1}
              name={name}
              tone={member === kameti.managerId ? 'self' : 'member'}
              onClick={canRemove ? () => setRemoving(member) : undefined}
              label={canRemove ? `Remove ${name}` : undefined}
            />
          )
        })}
        {Array.from({ length: Math.max(open, 0) }, (_, index) => (
          <NumberCircle key={`open-${index}`} name="Open" tone="open" onClick={data.isManager ? () => setInviteOpen(true) : undefined} label="Invite someone to this spot" />
        ))}
      </div>
      <InviteSheet kameti={kameti} open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <ConfirmDialog
        open={removing !== null}
        title={`Remove ${removing ? data.nameOf(removing) : ''}?`}
        message="Their spot opens again."
        confirmLabel="Remove"
        danger
        onConfirm={() => void remove()}
        onCancel={() => setRemoving(null)}
      />
    </Screen>
  )
}
