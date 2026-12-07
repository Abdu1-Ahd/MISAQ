import type { HTMLAttributes } from 'react'
import { cn } from '../../utils/cn'

type CardVariant = 'default' | 'tinted'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant
}

/** Cards separate through hairline borders and tonal layering, never heavy shadows (DESIGN.md Elevation). */
export function Card({ variant = 'default', className, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg p-4',
        variant === 'default' && 'border border-border-subtle bg-card',
        variant === 'tinted' && 'border-[1.5px] border-mint-border bg-mint-subtle',
        className,
      )}
      {...rest}
    />
  )
}
