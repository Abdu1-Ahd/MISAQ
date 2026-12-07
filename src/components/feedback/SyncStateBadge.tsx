import type { SyncStatus } from '../../types/sync'
import { Badge, type BadgeTone } from '../ui/Badge'
import { Clock, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react'

const toneByStatus: Record<SyncStatus, BadgeTone> = {
  queued: 'pending',
  syncing: 'active',
  synced: 'paid',
  failed: 'passed',
}

const iconByStatus: Record<SyncStatus, React.ElementType> = {
  queued: Clock,
  syncing: RefreshCw,
  synced: CheckCircle2,
  failed: AlertCircle,
}

const labelByStatus: Record<SyncStatus, string> = {
  queued: 'Queued',
  syncing: 'Syncing',
  synced: 'Synced',
  failed: 'Failed',
}

/** Maps a sync operation status to the shared badge language (saved-locally / syncing / synced / failed). */
export function SyncStateBadge({ status }: { status: SyncStatus }) {
  const Icon = iconByStatus[status]
  return (
    <Badge tone={toneByStatus[status]} className="inline-flex items-center gap-1">
      <Icon className="size-3" />
      {labelByStatus[status]}
    </Badge>
  )
}
