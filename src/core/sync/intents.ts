import { enqueue } from './syncQueue'
import type { SyncOperationType } from './sync.types'
import type { KametiId, SyncOperationId } from '../../types/common'

let lastStamp = 0
/** Strictly increasing ISO stamps: the queue replays oldest-first, so ties would break create → update → start ordering. */
const nextStamp = () => new Date((lastStamp = Math.max(Date.now(), lastStamp + 1))).toISOString()

/** Queues one durable sync intent. Call inside the same Dexie transaction as the local write. */
export function queueOperation(type: SyncOperationType, aggregateId: string, dedupeKey: string, payload: unknown, localVersion = 0): Promise<void> {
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
