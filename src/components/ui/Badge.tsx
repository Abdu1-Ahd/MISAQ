import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

export type BadgeTone = 'paid' | 'pending' | 'late' | 'turn' | 'passed' | 'active' | 'neutral'

const toneClasses: Record<BadgeTone, string> = {
  paid: 'bg-success-light text-success-dark',
  pending: 'bg-amber-light text-amber-dark',
  late: 'bg-danger-light text-danger-dark',
  turn: 'bg-turn text-on-turn',
  passed: 'bg-border-subtle text-passed',
  active: 'bg-primary-container text-on-primary-container',
  neutral: 'bg-ink-muted/10 text-ink-muted',
}

export interface BadgeProps {
  tone: BadgeTone
  icon?: ReactNode
  className?: string
  children: ReactNode
}

/** Pill-shaped status chip — categorical metadata, distinct from clickable cards (DESIGN.md Shapes). */
export function Badge({ tone, icon, className, children }: BadgeProps) {
  icon ??= tone === 'paid' ? <PaidIcon /> : tone === 'pending' || tone === 'late' ? <PendingIcon /> : undefined
  return (
    <span className={cn('inline-flex items-center gap-1 transition-colors duration-300 rounded-full px-3 py-1 text-sm font-bold whitespace-nowrap', toneClasses[tone], className)}>
      {icon}
      {children}
    </span>
  )
}

export function PaidIcon() {
  return <span aria-hidden>✓</span>
}

export function PendingIcon() {
  return <span aria-hidden className="font-extrabold">!</span>
}
