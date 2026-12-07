import type { ReactNode } from 'react'

export interface SectionProps {
  title?: string
  action?: ReactNode
  children: ReactNode
}

export function Section({ title, action, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-3">
      {(title || action) && (
        <div className="flex items-center justify-between gap-2">
          {title && <h2 className="text-base font-bold text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
