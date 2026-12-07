import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Check, CloudOff, LayoutGrid, List } from 'lucide-react'
import { Badge, BarButton, NumberCircle, ProgressBar, Screen, SpeakButton, usePane, useToast } from '../../components'
import { DeleteKametiButton, ManagerTabs, TurnSummary } from './managerPane'
import { periodRepository } from '../../core/repository/periodRepository'
import { gate } from '../kameti-shared/gate'
import { formatMonth, paymentSummary, useKameti, useShell } from '../kameti-shared/useKameti'
import { cn } from '../../utils/cn'
import type { PaymentStatus } from '../../types/payment'
import type { UserId } from '../../types/common'

/** S-10 Payments (grid, or list with `?view=list`): tap a member to mark Paid / Pending, with Undo (task T2). */
export default function PaymentsScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const shell = useShell()
  const showToast = useToast()
  const [params, setParams] = useSearchParams()
  const pane = usePane()
  // Desktop pane defaults to the list (Figma D-01); phones default to the grid.
  const listView = pane ? params.get('view') !== 'grid' : params.get('view') === 'list'
  const toggleView = () => setParams(listView ? (pane ? { view: 'grid' } : {}) : pane ? {} : { view: 'list' }, { replace: true })

  const blocked = gate(data, true)
  if (blocked) return blocked
  const { kameti } = data.detail!
  const period = data.period
  if (kameti.status === 'processing') return <Navigate to={`/kameti/${kameti.id}/members`} replace />

  const { paid, total } = paymentSummary(kameti, period)
  const statusOf = (member: UserId): PaymentStatus => period?.payments[member]?.status ?? 'pending'
  const due = kameti.memberOrder.filter((member) => statusOf(member) === 'pending').map(data.nameOf)

  async function setStatus(member: UserId, status: PaymentStatus) {
    if (!period) return
    await periodRepository.setPayment(kameti.id, period.id, member, status, kameti.version)
  }

  async function toggle(member: UserId) {
    const previous = statusOf(member)
    const next: PaymentStatus = previous === 'paid' ? 'pending' : 'paid'
    const name = data.nameOf(member)
    try {
      await setStatus(member, next)
      showToast({
        message: next === 'paid' ? `✓ ${name} paid` : `${name} marked Pending`,
        tone: next === 'paid' ? 'success' : 'info',
        action: { label: 'Undo', onClick: () => void setStatus(member, previous) },
      })
    } catch {
      showToast({ message: 'Not saved. Try again.', tone: 'error' })
    }
  }

  return (
    <Screen
      title={pane ? kameti.name : period ? formatMonth(period.startDate) : 'Payments'}
      back={`/kameti/${kameti.id}/manager`}
      tabs={<ManagerTabs kameti={kameti} />}
      actions={
        <>
          <BarButton label={listView ? 'Show as grid' : 'Show as list'} onClick={toggleView}>
            {listView ? <LayoutGrid /> : <List />}
          </BarButton>
          <SpeakButton text={`${paid} of ${total} paid.${due.length ? ` Still due: ${due.join(', ')}.` : ''}`} />
          {pane && <DeleteKametiButton kameti={kameti} />}
        </>
      }
      footer={<SyncLine online={shell.online} pending={shell.pendingCount} />}
    >
      {pane && <TurnSummary data={data} />}
      {!period ? (
        <p className="py-10 text-center text-base text-ink-muted">Payments open when the first turn starts.</p>
      ) : listView ? (
        <ul className="flex flex-col gap-2">
          {kameti.memberOrder.map((member, index) => {
            const status = statusOf(member)
            const name = data.nameOf(member)
            return (
              <li key={member}>
                <button
                  type="button"
                  onClick={() => void toggle(member)}
                  aria-label={`${name}, ${status}. Tap to mark ${status === 'paid' ? 'Pending' : 'Paid'}`}
                  className="flex w-full items-center gap-3 rounded-2xl border border-border-subtle bg-card p-3 text-left active:scale-[0.99]"
                >
                  <span
                    className={cn(
                      'tnum flex size-10 items-center justify-center rounded-full border-2 text-base font-bold text-ink',
                      status === 'paid' ? 'border-success bg-success-light' : 'border-amber-accent bg-amber-light',
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="flex-1 text-base font-medium text-ink">{name}</span>
                  <Badge tone={status}>{status === 'paid' ? 'Paid' : 'Pending'}</Badge>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <>
          {!pane && (
            <div className="flex flex-col items-center gap-2 px-8">
              <p className="tnum text-2xl font-bold text-primary">
                {paid}/{total}
              </p>
              <ProgressBar value={paid} max={total} />
            </div>
          )}
          <div className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-4">
            {kameti.memberOrder.map((member, index) => {
              const status = statusOf(member)
              const name = data.nameOf(member)
              return (
                <NumberCircle
                  key={member}
                  number={index + 1}
                  name={name}
                  tone={status}
                  caption={status === 'pending' ? 'Due' : undefined}
                  onClick={() => void toggle(member)}
                  label={`${name}, ${status}. Tap to mark ${status === 'paid' ? 'Pending' : 'Paid'}`}
                />
              )
            })}
          </div>
        </>
      )}
    </Screen>
  )
}

/** "✓ Synced" / "Saved offline" footer line (Figma S-10, State: Offline saved). */
function SyncLine({ online, pending }: { online: boolean; pending: number }) {
  if (!online || pending > 0) {
    return (
      <p role="status" className="flex items-center justify-center gap-2 rounded-xl border border-amber-accent/40 bg-amber-light px-3 py-3 text-sm font-semibold text-amber-dark">
        <CloudOff className="size-4" /> {online ? 'Saving…' : 'Saved offline'}
      </p>
    )
  }
  return (
    <p role="status" className="flex items-center justify-center gap-2 py-2 text-sm font-medium text-ink-muted">
      <Check className="size-4 text-success" /> Synced
    </p>
  )
}
