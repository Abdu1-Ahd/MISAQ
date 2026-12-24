import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { BarButton, CalendarTile, ConfirmDialog, ProgressBar, RupeeAmount, useToast } from '../../components'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { paymentSummary, turnAmount, type useKameti } from '../kameti-shared/useKameti'
import { cn } from '../../utils/cn'
import type { Kameti } from '../../types/kameti'

type KametiData = ReturnType<typeof useKameti>

const TABS = [
  ['payments', 'Payments'],
  ['members', 'Members'],
  ['history', 'History'],
  ['edit', 'Edit'],
] as const

/** Desktop pane tabs for a started Kameti (Figma D-01, D-02, D-07, D-08). They replace the mobile hub menu. */
export function ManagerTabs({ kameti }: { kameti: Kameti }) {
  const { pathname } = useLocation()
  if (kameti.status === 'processing') return null
  return (
    <nav aria-label="Kameti sections" className="flex gap-6 border-b border-border-subtle px-4">
      {TABS.map(([path, label]) => {
        const active = pathname.endsWith(`/${path}`)
        return (
          <Link
            key={path}
            to={`/kameti/${kameti.id}/${path}`}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-mb-px flex min-h-12 items-center border-b-[3px] text-base',
              active ? 'border-primary font-bold text-primary' : 'border-transparent font-semibold text-ink-muted hover:text-ink',
            )}
          >
            {label}
          </Link>
        )
      })}
    </nav>
  )
}

/** This turn's collection and who receives it (S-09 hub body; top of the desktop Payments tab). */
export function TurnSummary({ data }: { data: KametiData }) {
  const { kameti } = data.detail!
  const { paid, total } = paymentSummary(kameti, data.period, data.now)
  const amount = turnAmount(kameti, data.period)
  const holder = data.currentTurn && data.nameOf(data.currentTurn.userId)
  return (
    <>
      <section className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-card p-4" aria-label="This turn's collection">
        <div className="flex items-baseline justify-between gap-2">
          <p className="tnum text-2xl font-bold text-primary">
            {paid}/{total}
          </p>
          <RupeeAmount amount={paid * amount} className="font-medium text-ink-muted" />
        </div>
        <ProgressBar value={paid} max={total} />
      </section>
      {data.currentTurn && (
        <section className="flex items-center gap-3 rounded-2xl border-[1.5px] border-mint-border bg-mint-subtle p-3" aria-label="This turn">
          <CalendarTile date={data.currentTurn.startDate} />
          <div className="min-w-0">
            <p className="line-clamp-2 wrap-anywhere text-lg font-bold text-ink">{holder}</p>
            <p className="text-base text-ink-muted">Gets {formatCurrency(amount * total)}</p>
          </div>
        </section>
      )}
    </>
  )
}

/** Lobby-only (PRD F-40: delete only while processing): trash button + confirm; on success goes Home. */
export function DeleteKametiButton({ kameti }: { kameti: Kameti }) {
  const navigate = useNavigate()
  const showToast = useToast()
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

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
        title="Delete Kameti?"
        message="This cannot be undone."
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={() => void deleteKameti()}
        onCancel={() => setOpen(false)}
      />
    </>
  )
}
