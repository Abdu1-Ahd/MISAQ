import type { HTMLAttributes } from 'react'
import { cn } from '../../utils/cn'

/**
 * Single-column fluid shell: content capped at 480px on larger displays (DESIGN.md),
 * bottom padding clears the fixed bottom navigation.
 */
export function PageContainer({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return <main className={cn('mx-auto w-full max-w-[480px] px-4 pt-4 pb-24', className)} {...rest} />
}
