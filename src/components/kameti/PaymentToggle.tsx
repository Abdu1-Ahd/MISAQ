import { cn } from '../../utils/cn'
import type { PaymentStatus } from '../../types/payment'
import { PaidIcon, PendingIcon } from '../ui/Badge'

export interface PaymentToggleProps {
  status: PaymentStatus
  onChange: (next: PaymentStatus) => void
  disabled?: boolean
}

/**
 * Quick-pay segmented toggle (DESIGN.md Buttons §1): one tap flips Pending⇄Paid with
 * instant local feedback. Purely presentational — persistence is the caller's job.
 */
export function PaymentToggle({ status, onChange, disabled = false }: PaymentToggleProps) {
  return (
    <div role="group" aria-label="Mark payment status" className="inline-flex overflow-hidden rounded-full border border-border-subtle">
      <button
        type="button"
        disabled={disabled}
        aria-pressed={status === 'pending'}
        onClick={() => onChange('pending')}
        className={cn(
          'touch-target inline-flex items-center gap-1.5 px-3 text-xs font-bold transition-colors',
          status === 'pending' ? 'bg-amber-light text-amber-dark' : 'bg-card text-ink-muted',
        )}
      >
        <PendingIcon />
        Pending
      </button>
      <button
        type="button"
        disabled={disabled}
        aria-pressed={status === 'paid'}
        onClick={() => onChange('paid')}
        className={cn(
          'touch-target inline-flex items-center gap-1.5 px-3 text-xs font-bold transition-colors',
          status === 'paid' ? 'bg-success-light text-success-dark' : 'bg-card text-ink-muted',
        )}
      >
        <PaidIcon />
        Paid
      </button>
    </div>
  )
}
