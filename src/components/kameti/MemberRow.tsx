import type { ReactNode } from 'react'
import { Avatar } from '../ui/Avatar'
import { Card } from '../ui/Card'
import { cn } from '../../utils/cn'

export interface MemberRowProps {
  name: string
  turnIndex: number
  trailing?: ReactNode
  highlighted?: boolean
}

/** Standard member row: avatar circle, turn number, full name, trailing badge/slot (DESIGN.md §3). */
export function MemberRow({ name, turnIndex, trailing, highlighted = false }: MemberRowProps) {
  return (
    <Card className={cn('flex items-center gap-3 p-3', highlighted && 'border-[1.5px] border-mint-border bg-mint-subtle')}>
      <Avatar name={name} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-ink-muted">Turn {turnIndex + 1}</p>
        <p className="truncate text-sm font-bold text-ink">{name}</p>
      </div>
      {trailing}
    </Card>
  )
}
