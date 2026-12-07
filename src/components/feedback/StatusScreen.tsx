import type { ReactNode } from 'react'
import { usePane } from '../layout/Screen'
import { cn } from '../../utils/cn'

/** Full-page message: Session expired, No access, Empty (Figma state frames). In the desktop pane it is a card. */
export function StatusScreen({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  const pane = usePane()
  return (
    <div className={cn('mx-auto flex w-full flex-col px-4 pb-4', pane ? 'gap-6 rounded-2xl border border-border-subtle bg-card pt-16' : 'min-h-dvh max-w-(--app-col)')}>
      <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
        <h1 className="text-xl font-bold text-ink">{title}</h1>
        <p className="text-base text-ink-muted">{message}</p>
      </div>
      {action}
    </div>
  )
}
