import type { TurnState } from '../../core/engine/kametiEngine'
import { Card } from '../ui/Card'
import { Badge, PendingIcon } from '../ui/Badge'
import { CountdownPill } from './CountdownPill'
import { RupeeAmount } from './RupeeAmount'
import { cn } from '../../utils/cn'
import type { Countdown } from '../../core/engine/kametiEngine'

export interface TurnCardProps {
  state: TurnState
  holderName: string
  amount: number
  countdown: Countdown
  isOwnTurn?: boolean
  /** Short human date for the payout window, already formatted by the caller. */
  periodLabel: string
}

/**
 * Featured turn card — hero variant for the viewer's own/current turn (nested mint border),
 * gentle neutral treatment once passed (DESIGN.md §3).
 */
export function TurnCard({ state, holderName, amount, countdown, isOwnTurn = false, periodLabel }: TurnCardProps) {
  const featured = isOwnTurn || state === 'current'
  return (
    <Card variant={featured ? 'tinted' : 'default'} className={cn('flex flex-col gap-2', state === 'passed' && 'opacity-75')}>
      <div className="flex items-center justify-between gap-2">
        <Badge tone={state === 'passed' ? 'passed' : state === 'current' ? 'active' : 'pending'} icon={state === 'passed' ? undefined : state === 'current' ? <PendingIcon /> : undefined}>
          {state === 'passed' ? 'Passed' : state === 'current' ? 'Current Turn' : 'Next Turn'}
        </Badge>
        {isOwnTurn && <Badge tone="active">Your Turn</Badge>}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-extrabold text-ink">{holderName}</p>
          <p className="text-sm font-medium text-ink-muted">{periodLabel}</p>
        </div>
        <RupeeAmount amount={amount} size="lg" />
      </div>
      {state !== 'passed' && <CountdownPill countdown={countdown} />}
    </Card>
  )
}
