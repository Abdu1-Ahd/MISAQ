import { cn } from '../../utils/cn'

export interface OfflineBannerProps {
  online: boolean
  /** Count of queued sync operations; > 0 shows the waiting-to-sync state even while online. */
  pendingCount?: number
}

/**
 * Distinguishes offline availability from sync state (plan WP-4):
 * offline = informational mint; pending writes = amber reminder, never punitive.
 */
export function OfflineBanner({ online, pendingCount = 0 }: OfflineBannerProps) {
  if (!online) {
    return (
      <p role="status" className="rounded-md bg-primary-container px-3 py-2 text-sm font-medium text-on-primary-container">
        Offline - Changes saved locally
      </p>
    )
  }
  if (pendingCount > 0) {
    return (
      <p role="status" className="rounded-md bg-amber-light px-3 py-2 text-sm font-medium text-amber-dark">
        {pendingCount} pending update{pendingCount !== 1 ? 's' : ''}
      </p>
    )
  }
  return null
}

export function OfflinePill({ online, className }: { online: boolean; className?: string }) {
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap',
        online ? 'bg-primary-container text-on-primary-container' : 'bg-amber-light text-amber-dark',
        className,
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', online ? 'bg-success' : 'bg-amber-accent')} />
      {online ? 'Online' : 'Offline'}
    </span>
  )
}
