import type { ReactNode } from 'react'

export interface EmptyStateProps {
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border-subtle bg-card px-6 py-10 text-center">
      <p className="text-base font-bold text-ink">{title}</p>
      {description && <p className="max-w-[36ch] text-sm text-ink-muted">{description}</p>}
      {action}
    </div>
  )
}
