import { dayOfMonth, shortMonth } from '../../core/dates/dateUtils'
import { cn } from '../../utils/cn'

/** Calendar tile: dark month strip over the day number (Figma "Date tile"). */
export function CalendarTile({ date, size = 'md' }: { date: string | Date; size?: 'md' | 'lg' }) {
  const value = new Date(date)
  return (
    <span
      aria-label={`${dayOfMonth.format(value)} ${shortMonth.format(value)}`}
      className={cn(
        'flex shrink-0 flex-col overflow-hidden rounded-lg border-[1.5px] border-mint-border bg-card text-center',
        size === 'lg' ? 'w-20' : 'w-12',
      )}
    >
      <span aria-hidden className={cn('bg-primary font-bold text-on-primary', size === 'lg' ? 'py-1 text-sm' : 'text-xs')}>
        {shortMonth.format(value)}
      </span>
      <span aria-hidden className={cn('tnum font-bold text-ink', size === 'lg' ? 'py-4 text-2xl' : 'py-1 text-base')}>
        {dayOfMonth.format(value)}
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
