import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../utils/cn'
import { Spinner } from './Spinner'

type ButtonVariant = 'primary' | 'secondary' | 'secondary-outline' | 'tonal' | 'danger' | 'ghost'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  loading?: boolean
  icon?: ReactNode
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:opacity-90 active:scale-[0.98]',
  secondary: 'bg-secondary-container text-on-secondary-container hover:opacity-90 active:scale-[0.98]',
  'secondary-outline': 'border-[1.5px] border-border-cool bg-card text-primary hover:bg-mint-subtle active:scale-[0.98]',
  tonal: 'border border-mint-border bg-primary-tint text-primary hover:bg-mint-subtle active:scale-[0.98]',
  danger: 'bg-danger text-white hover:bg-danger-dark active:scale-[0.98]',
  ghost: 'bg-transparent text-primary hover:bg-mint-subtle active:scale-[0.98]',
}

const baseClasses = 'touch-target inline-flex items-center justify-center gap-2 rounded-button px-5 text-base font-semibold transition-all'

/** A navigation that looks like a button. Never nest a Button inside a Link. */
export function ButtonLink({ to, replace, variant = 'primary', className, children }: { to: string; replace?: boolean; variant?: ButtonVariant; className?: string; children: ReactNode }) {
  return (
    <Link to={to} replace={replace} className={cn(baseClasses, variantClasses[variant], className)}>
      {children}
    </Link>
  )
}

export function Button({ variant = 'primary', loading = false, icon, disabled, className, children, type, ...rest }: ButtonProps) {
  return (
    <button
      type={type ?? 'button'}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        baseClasses,
        // Instead of the variant, not on top of it: its white text would win and vanish on the grey.
        disabled && !loading ? 'cursor-not-allowed bg-surface-container-highest text-ink-muted' : variantClasses[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner className="size-5" /> : icon ? <span className="flex items-center justify-center [&>svg]:size-5">{icon}</span> : null}
      {children && <span>{children}</span>}
    </button>
  )
}

/** Round 48px icon button for app-bar actions. */
export function BarButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="touch-target inline-flex items-center justify-center rounded-full hover:bg-mint-border/30 [&>svg]:size-6">
      {children}
    </button>
  )
}
