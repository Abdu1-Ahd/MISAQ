import { database } from '../db/database'
import { MAX_SYNC_RETRIES, SYNC_RETRY_BASE_DELAY_MS, SYNC_RETRY_MAX_DELAY_MS } from '../config/constants'
import { isRetryableAppError, toAppError } from '../errors/errorMapping'
import { claimOperation, pendingOperations } from './syncQueue'
import { useSyncStore } from './syncStore'
import type { SyncOperation, SyncProcessor } from './sync.types'

export async function processQueue(processor: SyncProcessor, now = new Date()): Promise<{ synced: number; failed: number }> {
  const operations = await pendingOperations(now.toISOString())
  let synced = 0
  let failed = 0
  for (const queuedOperation of operations) {
    const operation = await claimOperation(queuedOperation.id, now.toISOString())
    if (!operation) continue
    try {
      await processor(operation)
      await database.syncOperations.update(operation.id, { status: 'synced', error: undefined })
      synced += 1
    } catch (error) {
      const appError = toAppError(error)
      const retryCount = operation.retryCount + 1
      const retry = isRetryableAppError(appError) && retryCount <= MAX_SYNC_RETRIES
      await database.syncOperations.update(operation.id, {
        status: retry ? 'queued' : 'failed',
        retryCount,
        nextRetryAt: new Date(now.getTime() + Math.min(SYNC_RETRY_BASE_DELAY_MS * 2 ** retryCount, SYNC_RETRY_MAX_DELAY_MS)).toISOString(),
        error: appError.message,
      })
      failed += 1
    }
  }
  await refreshSyncStore()
  return { synced, failed }
}

/** A crash mid-sync can strand operations in 'syncing' — requeue them on startup. */
async function requeueStuckOperations(): Promise<void> {
  const stuck = await database.syncOperations.where('status').equals('syncing').toArray()
  if (stuck.length === 0) return
  await database.transaction('rw', database.syncOperations, async () => {
    for (const operation of stuck) await database.syncOperations.update(operation.id, { status: 'queued' })
  })
}

export async function refreshSyncStore(): Promise<void> {
  const [pendingCount, failedCount] = await Promise.all([
    database.syncOperations.where('status').equals('queued').count(),
    database.syncOperations.where('status').equals('failed').count(),
  ])
  useSyncStore.setState({ pendingCount, failedCount })
}

let activeProcessor: SyncProcessor | undefined

/**
 * Runs the queue at meaningful moments — startup, back-online, foreground return,
 * and right after an enqueue (requestSyncRun). No polling timers (plan §15.7).
 * Concurrent tabs are safe without a leader: claimOperation claims each operation
 * atomically inside a Dexie transaction.
 */
export function startSyncLoop(processor: SyncProcessor): () => void {
  activeProcessor = processor
  const run = () => {
    void processQueue(processor)
  }
  const onOnline = () => {
    if (navigator.onLine) run()
  }
  const onVisible = () => {
    if (!document.hidden && navigator.onLine) run()
  }
  void requeueStuckOperations().then(run)
  window.addEventListener('online', onOnline)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    activeProcessor = undefined
    window.removeEventListener('online', onOnline)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

/** Called right after an operation is enqueued so sync starts immediately when online. */
export function requestSyncRun(): void {
  if (activeProcessor && navigator.onLine) void processQueue(activeProcessor)
}

export type { SyncOperation }
