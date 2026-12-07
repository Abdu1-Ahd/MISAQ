import { cn } from '../../utils/cn'
import type { Countdown } from '../../core/engine/kametiEngine'

const toneClasses: Record<Countdown['label'], string> = {
  before: 'bg-primary-container text-on-primary-container',
  today: 'bg-amber-light text-amber-dark',
  passed: 'bg-ink-muted/10 text-ink-muted',
}

export function CountdownPill({ countdown, className }: { countdown: Countdown; className?: string }) {
  const text =
    countdown.label === 'before'
      ? `In ${countdown.totalDays} days`
      : countdown.label === 'today'
        ? 'Today'
        : 'Passed'
  return (
    <span className={cn('tnum inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold', toneClasses[countdown.label], className)}>
      {text}
    </span>
  )
}
