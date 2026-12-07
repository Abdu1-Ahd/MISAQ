import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { MoreHorizontal } from 'lucide-react'
import { BarButton, BottomSheet, Button, Screen, SpeakButton, usePane } from '../../components'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { gate } from '../kameti-shared/gate'
import { paymentSummary, useKameti } from '../kameti-shared/useKameti'
import { DeleteKametiDialog, TurnSummary } from './managerPane'
import { cn } from '../../utils/cn'

/** S-09 Manager hub (+ S-09b menu, delete dialog): this turn's collection and who receives it. Desktop opens the Payments tab instead. */
export default function ManagerKametiScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const pane = usePane()
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const blocked = gate(data, true)
  if (blocked) return blocked
  const { kameti } = data.detail!
  if (kameti.status === 'processing') return <Navigate to={`/kameti/${kameti.id}/members`} replace />
  if (pane) return <Navigate to={`/kameti/${kameti.id}/payments`} replace />

  const { paid, total } = paymentSummary(kameti, data.period)
  const holder = data.currentTurn && data.nameOf(data.currentTurn.userId)
  const payout = kameti.amount * total
  const base = `/kameti/${kameti.id}`

  const menu = [
    { label: 'Members', to: `${base}/members` },
    { label: 'Payments as list', to: `${base}/payments?view=list` },
    { label: 'Payment history', to: `${base}/history` },
    { label: 'Edit details', to: `${base}/edit` },
  ]
  const item = 'flex min-h-12 w-full items-center px-1 text-left text-base font-medium'

  return (
    <Screen
      title={kameti.name}
      back="/dashboard"
      actions={
        <>
          <SpeakButton text={`${kameti.name}. ${paid} of ${total} paid.${holder ? ` ${holder} gets ${formatCurrency(payout)} this turn.` : ''}`} />
          <BarButton label="More options" onClick={() => setMenuOpen(true)}>
            <MoreHorizontal />
          </BarButton>
        </>
      }
      footer={
        <Link to={`${base}/payments`} className="contents">
          <Button className="w-full" tabIndex={-1}>
            Payments {paid}/{total}
          </Button>
        </Link>
      }
    >
      <TurnSummary data={data} />
      {kameti.status === 'completed' && <p className="text-center text-base text-ink-muted">All turns are done. This Kameti is in the Archive.</p>}

      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Options">
        <nav className="flex flex-col">
          {menu.map((entry) => (
            <Link key={entry.to} to={entry.to} className={cn(item, 'text-ink')}>
              {entry.label}
            </Link>
          ))}
          <button
            type="button"
            className={cn(item, 'text-danger')}
            onClick={() => {
              setMenuOpen(false)
              setConfirmDelete(true)
            }}
          >
            Delete Kameti
          </button>
        </nav>
      </BottomSheet>
      <DeleteKametiDialog kameti={kameti} open={confirmDelete} onClose={() => setConfirmDelete(false)} />
    </Screen>
  )
}
