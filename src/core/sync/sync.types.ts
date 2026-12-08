import type { KametiId, SyncOperationId } from '../../types/common'
import type { SyncStatus } from '../../types/sync'

export type { SyncStatus }

export const SYNC_OPERATION_TYPES = ['createKameti', 'updateKameti', 'startKameti', 'savePeriod', 'markPayment', 'saveProfile'] as const
export type SyncOperationType = (typeof SYNC_OPERATION_TYPES)[number]

export interface SyncOperation {
  id: SyncOperationId
  type: SyncOperationType
  aggregateId: KametiId
  /** Repeated operations with the same key coalesce to the latest queued value (plan §15.7). */
  dedupeKey: string
  payload: unknown
  localVersion: number
  retryCount: number
  status: SyncStatus
  createdAt: string
  nextRetryAt: string
  error?: string
}
/** Roster edits as changes, not a whole list: a name adds or renames a member, null removes them. */
export type MemberChanges = Record<string, string | null>

export type SyncProcessor = (operation: SyncOperation) => Promise<void>
