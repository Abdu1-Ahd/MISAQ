import type { ReactNode } from 'react'
import { Check, Clock, Plus, Star } from 'lucide-react'
import { APP_TIMEZONE } from '../../core/config/constants'
import { cn } from '../../utils/cn'

const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: APP_TIMEZONE })
const dayFmt = new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: APP_TIMEZONE })

/** Calendar tile: dark month strip over the day number (Figma "Date tile"). */
export function CalendarTile({ date, size = 'md' }: { date: string | Date; size?: 'md' | 'lg' }) {
  const value = new Date(date)
  return (
    <span
      aria-label={`${dayFmt.format(value)} ${monthFmt.format(value)}`}
      className={cn(
        'flex shrink-0 flex-col overflow-hidden rounded-lg border-[1.5px] border-mint-border bg-card text-center',
        size === 'lg' ? 'w-20' : 'w-12',
      )}
    >
      <span aria-hidden className={cn('bg-primary font-bold text-on-primary', size === 'lg' ? 'py-1 text-sm' : 'text-xs')}>
        {monthFmt.format(value)}
      </span>
      <span aria-hidden className={cn('tnum font-bold text-ink', size === 'lg' ? 'py-4 text-2xl' : 'py-1 text-base')}>
        {dayFmt.format(value)}
      </span>
    </span>
  )
}

export function ProgressBar({ value, max, className }: { value: number; max: number; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-mint-border', className)}
    >
      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  )
}

export type CircleTone = 'member' | 'paid' | 'pending' | 'open' | 'self'

const circleTones: Record<CircleTone, string> = {
  member: 'border-border-cool bg-mint-subtle text-ink',
  self: 'border-primary bg-mint-subtle text-ink',
  paid: 'border-success bg-success-light text-ink',
  pending: 'border-amber-accent bg-amber-light text-ink',
  open: 'border-dashed border-border-cool bg-transparent text-ink-muted',
}

const circleMarks: Partial<Record<CircleTone, ReactNode>> = {
  paid: <Check className="size-3" strokeWidth={3} />,
  pending: <Clock className="size-3" strokeWidth={3} />,
  self: <Star className="size-3" strokeWidth={3} />,
}

const markTones: Partial<Record<CircleTone, string>> = { paid: 'bg-success', pending: 'bg-amber-accent', self: 'bg-primary' }

/** Numbered member circle used by the lobby (S-05) and payment grid (S-10). */
export function NumberCircle({
  number,
  name,
  tone,
  caption,
  onClick,
  label,
}: {
  number?: number
  name: string
  tone: CircleTone
  caption?: ReactNode
  onClick?: () => void
  label?: string
}) {
  const body = (
    <>
      <span className={cn('relative flex size-16 items-center justify-center rounded-full border-[2.5px] text-2xl font-bold tnum', circleTones[tone])}>
        {tone === 'open' ? <Plus className="size-6" /> : number}
        {circleMarks[tone] && (
          <span aria-hidden className={cn('absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full text-white ring-2 ring-canvas', markTones[tone])}>
            {circleMarks[tone]}
          </span>
        )}
      </span>
      <span className={cn('line-clamp-2 wrap-anywhere max-w-full text-center text-base font-semibold', tone === 'open' ? 'text-ink-muted' : 'text-ink')}>{name}</span>
      {caption && <span className="text-sm font-bold text-amber-dark">{caption}</span>}
    </>
  )
  const classes = 'flex min-w-0 flex-col items-center gap-1 rounded-xl p-1'
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={label} className={cn(classes, 'active:scale-95 transition-transform')}>
      {body}
    </button>
  ) : (
    <div className={classes} aria-label={label}>
      {body}
    </div>
  )
}
