import { database } from '../db/database'
import { liveQuery } from '../db/queries'
import { MAX_SYNC_RETRIES, SYNC_RETRY_BASE_DELAY_MS, SYNC_RETRY_MAX_DELAY_MS } from '../config/constants'
import { isRetryableAppError, toAppError } from '../errors/errorMapping'
import { claimOperation } from './syncQueue'
import { useSyncStore } from './syncStore'
import type { SyncOperation, SyncProcessor } from './sync.types'
import type { Period } from '../../types/kameti'

let lastRun: Promise<unknown> = Promise.resolve()

/** Runs one at a time, so a second trigger cannot overtake a change that is still being sent. */
export function processQueue(processor: SyncProcessor, now?: Date): Promise<{ synced: number; failed: number }> {
  const run = lastRun.then(() => drain(processor, now ?? new Date()))
  lastRun = run.catch(() => undefined)
  return run
}

async function drain(processor: SyncProcessor, now: Date): Promise<{ synced: number; failed: number }> {
  // Changes to one Kameti must arrive in order: anything unsent (waiting or failed) holds back what follows it.
  const unsent = await database.syncOperations.where('status').anyOf('queued', 'syncing', 'failed').sortBy('createdAt')
  const blocked = new Set<string>()
  let synced = 0
  let failed = 0
  for (const queuedOperation of unsent) {
    if (blocked.has(queuedOperation.aggregateId)) continue
    const operation = await claimOperation(queuedOperation.id, now.toISOString())
    if (!operation) {
      blocked.add(queuedOperation.aggregateId)
      continue
    }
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
      blocked.add(operation.aggregateId)
    }
  }
  return { synced, failed }
}

/** A crash mid-sync can strand operations in 'syncing' — requeue them on startup, and drop finished ones. */
async function requeueStuckOperations(): Promise<void> {
  await database.syncOperations.where('status').equals('synced').delete()
  const stuck = await database.syncOperations.where('status').equals('syncing').toArray()
  if (stuck.length === 0) return
  await database.transaction('rw', database.syncOperations, async () => {
    for (const operation of stuck) await database.syncOperations.update(operation.id, { status: 'queued' })
  })
}

/** Keeps the UI counts in step with the queue, including changes queued while offline. */
export function watchSyncCounts(): () => void {
  const subscription = liveQuery(async () => ({
    pendingCount: await database.syncOperations.where('status').anyOf('queued', 'syncing').count(),
    failedCount: await database.syncOperations.where('status').equals('failed').count(),
  })).subscribe((counts) => useSyncStore.setState(counts))
  return () => subscription.unsubscribe()
}

export async function retryFailed(): Promise<void> {
  await database.syncOperations.where('status').equals('failed').modify({ status: 'queued', retryCount: 0, nextRetryAt: new Date().toISOString(), error: undefined })
  requestSyncRun()
}

/** Gives up on failed changes. The pull restores the server's copy; what only exists on this phone is removed. */
export async function discardFailed(): Promise<void> {
  await database.transaction('rw', database.syncOperations, database.kametis, database.periods, async () => {
    const failed = await database.syncOperations.where('status').equals('failed').sortBy('createdAt')
    for (const { id, type, aggregateId, payload, createdAt } of failed) {
      const sameKameti = database.syncOperations.where('aggregateId').equals(aggregateId)
      if (type === 'createKameti' || type === 'startKameti') {
        // Everything queued after it was built on top of it, and would only be refused too.
        await sameKameti.filter((later) => later.createdAt >= createdAt).delete()
        await database.periods.where('kametiId').equals(aggregateId).delete()
      }
      if (type === 'createKameti') await database.kametis.delete(aggregateId)
      if (type === 'savePeriod') {
        const periodId = (payload as { period: Period }).period.id
        await database.periods.delete(periodId)
        await sameKameti.filter((later) => later.type === 'markPayment' && (later.payload as { periodId: string }).periodId === periodId).delete()
      }
      await database.syncOperations.delete(id)
    }
  })
}

let activeProcessor: SyncProcessor | undefined
let retryTimer: ReturnType<typeof setTimeout> | undefined

/** Runs the queue, then sets one timer for the earliest change that is waiting out its backoff. */
async function runAndSchedule(processor: SyncProcessor): Promise<void> {
  const startedAt = new Date().toISOString()
  await processQueue(processor)
  const next = await database.syncOperations.where('status').equals('queued').filter((operation) => operation.retryCount > 0 && operation.nextRetryAt > startedAt).sortBy('nextRetryAt')
  clearTimeout(retryTimer)
  if (!next[0] || activeProcessor !== processor) return
  retryTimer = setTimeout(() => {
    if (navigator.onLine) void runAndSchedule(processor)
  }, Math.max(Date.parse(next[0].nextRetryAt) - Date.now(), 0))
}

/**
 * Runs the queue at meaningful moments — startup, back-online, foreground return,
 * right after an enqueue (requestSyncRun), and when a retry falls due. No polling.
 * Concurrent tabs are safe without a leader: claimOperation claims each operation
 * atomically inside a Dexie transaction.
 */
export function startSyncLoop(processor: SyncProcessor): () => void {
  activeProcessor = processor
  const run = () => {
    void runAndSchedule(processor)
  }
  const onOnline = () => {
    if (navigator.onLine) run()
  }
  const onVisible = () => {
    if (!document.hidden && navigator.onLine) run()
  }
  const stopCounts = watchSyncCounts()
  void requeueStuckOperations().then(run)
  window.addEventListener('online', onOnline)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    activeProcessor = undefined
    clearTimeout(retryTimer)
    stopCounts()
    window.removeEventListener('online', onOnline)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

/** Called right after an operation is enqueued so sync starts immediately when online. */
export function requestSyncRun(): void {
  if (activeProcessor && navigator.onLine) void runAndSchedule(activeProcessor)
}

export type { SyncOperation }
