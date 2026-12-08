import { formatCurrency } from '../../core/currency/formatCurrency'
import { cn } from '../../utils/cn'

export interface RupeeAmountProps {
  amount: number
  size?: 'md' | 'lg'
  className?: string
}

/** Tabular-numeral PKR display — stable digits prevent UI jitter during updates (DESIGN.md). */
export function RupeeAmount({ amount, size = 'md', className }: RupeeAmountProps) {
  return (
    <span className={cn('tnum font-extrabold whitespace-nowrap text-ink', size === 'lg' ? 'text-2xl' : 'text-base', className)}>
      {formatCurrency(amount)}
    </span>
  )
}
