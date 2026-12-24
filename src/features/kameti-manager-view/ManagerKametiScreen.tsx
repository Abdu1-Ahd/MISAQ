import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { MoreHorizontal } from 'lucide-react'
import { BarButton, BottomSheet, Screen, SpeakButton, usePane, ButtonLink } from '../../components'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { gate } from '../kameti-shared/gate'
import { isFinished, paymentSummary, turnAmount, useKameti } from '../kameti-shared/useKameti'
import { TurnSummary } from './managerPane'

/** S-09 Manager hub (+ S-09b menu): this turn's collection and who receives it. Desktop opens the Payments tab instead. */
export default function ManagerKametiScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const pane = usePane()
  const [menuOpen, setMenuOpen] = useState(false)

  const blocked = gate(data, true)
  if (blocked) return blocked
  const { kameti } = data.detail!
  if (kameti.status === 'processing') return <Navigate to={`/kameti/${kameti.id}/members`} replace />
  if (pane) return <Navigate to={`/kameti/${kameti.id}/payments`} replace />

  const { paid, total } = paymentSummary(kameti, data.period, data.now)
  const holder = data.currentTurn && data.nameOf(data.currentTurn.userId)
  const payout = turnAmount(kameti, data.period) * total
  const base = `/kameti/${kameti.id}`

  const menu = [
    { label: 'Members', to: `${base}/members` },
    { label: 'Payments as list', to: `${base}/payments?view=list` },
    { label: 'Payment history', to: `${base}/history` },
    { label: 'Edit details', to: `${base}/edit` },
  ]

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
        <ButtonLink to={`${base}/payments`} className="w-full">Payments {paid}/{total}</ButtonLink>
      }
    >
      <TurnSummary data={data} />
      {isFinished(kameti, data.now) && <p className="text-center text-base text-ink-muted">All turns are done. This Kameti is in the Archive.</p>}

      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Options">
        <nav className="flex flex-col">
          {menu.map((entry) => (
            <Link key={entry.to} to={entry.to} className="flex min-h-12 w-full items-center px-1 text-left text-base font-medium text-ink">
              {entry.label}
            </Link>
          ))}
        </nav>
      </BottomSheet>
    </Screen>
  )
}
