import { database } from '../db/database'
import { enqueue } from './syncQueue'
import type { SyncOperationType } from './sync.types'
import type { KametiId, SyncOperationId } from '../../types/common'

let lastStamp = 0
/** Strictly increasing ISO stamps: the queue replays oldest-first, so ties would break create → update → start ordering. */
const nextStamp = () => new Date((lastStamp = Math.max(Date.now(), lastStamp + 1))).toISOString()

/** Queues one durable sync intent. Call inside the same Dexie transaction as the local write. */
export async function queueOperation(type: SyncOperationType, aggregateId: string, dedupeKey: string, payload: unknown, localVersion = 0): Promise<void> {
  // The clock may have been moved back since the last change, even across a restart: still queue behind what is unsent.
  const unsent = await database.syncOperations.where('status').anyOf('queued', 'syncing', 'failed').sortBy('createdAt')
  lastStamp = Math.max(lastStamp, Date.parse(unsent.at(-1)?.createdAt ?? '') || 0)
  const nowIso = nextStamp()
  return enqueue({
    id: crypto.randomUUID() as SyncOperationId,
    type,
    aggregateId: aggregateId as KametiId,
    dedupeKey,
    payload,
    localVersion,
    retryCount: 0,
    status: 'queued',
    createdAt: nowIso,
    nextRetryAt: nowIso,
  })
}
