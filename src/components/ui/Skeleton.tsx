import type { HTMLAttributes } from 'react'
import { cn } from '../../utils/cn'

export type SkeletonProps = HTMLAttributes<HTMLDivElement>

export function Skeleton({ className, ...rest }: SkeletonProps) {
  return <div aria-hidden className={cn('animate-pulse rounded-md bg-ink-muted/15', className)} {...rest} />
}
