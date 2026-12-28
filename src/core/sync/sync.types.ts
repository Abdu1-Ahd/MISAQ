import type { Kameti } from '../../types/kameti'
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

/**
 * Settings edits as changes too: an edit from an out-of-date phone must not revert newer ones.
 * `status` is deliberately absent; only Start moves it.
 */
export type KametiPatch = Partial<Pick<Kameti, 'name' | 'amount' | 'frequencyValue' | 'frequencyUnit' | 'memberCap' | 'deleted' | 'firstTurnDate'>> & { managerName?: string; managerPicture?: string }

/** Every setting of a whole Kameti. Also reads changes queued by the previous app version, which held one. */
export const settingsOf = ({ name, amount, frequencyValue, frequencyUnit, memberCap, deleted = false, firstTurnDate, status, memberNames, memberPictures, managerId }: Kameti): KametiPatch => {
  const managerName = memberNames?.[managerId]
  const managerPicture = memberPictures?.[managerId]
  return { name, amount, frequencyValue, frequencyUnit, memberCap, deleted, ...(firstTurnDate && status === 'processing' ? { firstTurnDate } : {}), ...(managerName ? { managerName } : {}), ...(managerPicture ? { managerPicture } : {}) }
}

/** A Start refused because the members are no longer the ones it was made with. Shown as it is. */
export const ROSTER_CHANGED = 'Someone joined or left. Discard, then start again.'

export type SyncProcessor = (operation: SyncOperation) => Promise<void>
