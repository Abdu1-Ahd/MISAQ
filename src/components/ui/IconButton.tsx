import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../utils/cn'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name — icon-only buttons must be labelled. */
  label: string
}

export function IconButton({ label, className, type, children, ...rest }: IconButtonProps) {
  return (
    <button
      type={type ?? 'button'}
      aria-label={label}
      title={label}
      className={cn(
        'touch-target inline-flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-primary active:scale-[0.98] transition-colors',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
