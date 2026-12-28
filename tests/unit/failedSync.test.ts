import { beforeEach, describe, expect, it, vi } from 'vitest'
import { database } from '../../src/core/db/database'
import { enqueue } from '../../src/core/sync/syncQueue'
import { discardFailed, retryFailed, watchSyncCounts } from '../../src/core/sync/syncEngine'
import { useSyncStore } from '../../src/core/sync/syncStore'
import { ROSTER_CHANGED, type SyncOperation } from '../../src/core/sync/sync.types'

const operation = (overrides: Partial<SyncOperation> = {}): SyncOperation => ({
  id: crypto.randomUUID() as SyncOperation['id'],
  type: 'markPayment',
  aggregateId: 'kameti-1' as SyncOperation['aggregateId'],
  dedupeKey: 'markPayment:period-0:user-1',
  payload: {},
  localVersion: 1,
  retryCount: 0,
  status: 'queued',
  createdAt: new Date(0).toISOString(),
  nextRetryAt: new Date(0).toISOString(),
  ...overrides,
})

beforeEach(async () => {
  await database.delete()
  await database.open()
})

describe('failed changes', () => {
  it('counts changes as soon as they are queued, in flight or failed', async () => {
    const stop = watchSyncCounts()
    await enqueue(operation())
    await enqueue(operation({ dedupeKey: 'b', status: 'syncing' }))
    await enqueue(operation({ dedupeKey: 'c', status: 'failed' }))
    await vi.waitFor(() => expect(useSyncStore.getState()).toMatchObject({ pendingCount: 2, failedCount: 1, failedReason: undefined }))
    stop()
  })

  it('drops a failed change once a newer one replaces it, so a retry cannot bring back the old value', async () => {
    await enqueue(operation({ status: 'failed' }))
    await enqueue(operation())
    expect((await database.syncOperations.toArray()).map((entry) => entry.status)).toEqual(['queued'])
  })

  it('gives the banner the reason when a Start was refused for its roster', async () => {
    const stop = watchSyncCounts()
    await enqueue(operation({ type: 'startKameti', status: 'failed', error: ROSTER_CHANGED }))
    await vi.waitFor(() => expect(useSyncStore.getState().failedReason).toBe(ROSTER_CHANGED))
    stop()
  })

  it('queues failed changes again on retry', async () => {
    await enqueue(operation({ status: 'failed', retryCount: 6, nextRetryAt: '2999-01-01T00:00:00.000Z' }))
    await retryFailed()
    const [entry] = await database.syncOperations.toArray()
    expect(entry).toMatchObject({ status: 'queued', retryCount: 0 })
    expect(entry!.nextRetryAt <= new Date().toISOString()).toBe(true)
  })

  it('removes what only exists on this phone when failed changes are discarded', async () => {
    await database.kametis.put({ id: 'kameti-1' } as never)
    await database.periods.put({ id: 'other-0', kametiId: 'other' } as never)
    await database.kametis.put({ id: 'other' } as never)
    await enqueue(operation({ type: 'createKameti', status: 'failed' }))
    await enqueue(operation({ type: 'savePeriod', aggregateId: 'other' as SyncOperation['aggregateId'], dedupeKey: 'p', status: 'failed', payload: { period: { id: 'other-0' } } }))
    await discardFailed()
    expect(await database.syncOperations.count()).toBe(0)
    expect(await database.kametis.toCollection().primaryKeys()).toEqual(['other'])
    expect(await database.periods.count()).toBe(0)
  })

  it('discards, with a refused turn record, the later ones a wrong phone date queued behind it', async () => {
    const turn = (id: string, startDate: string, status: SyncOperation['status']) =>
      operation({ type: 'savePeriod', dedupeKey: id, status, payload: { period: { id, startDate } } })
    for (const id of ['kameti-1-0', 'kameti-1-1', 'kameti-1-2']) await database.periods.put({ id, kametiId: 'kameti-1' } as never)
    await enqueue(turn('kameti-1-1', '2999-01-01T00:00:00.000Z', 'failed'))
    await enqueue(turn('kameti-1-2', '2999-02-01T00:00:00.000Z', 'queued'))
    await enqueue(turn('kameti-1-0', '2000-01-01T00:00:00.000Z', 'queued'))
    await enqueue(operation({ dedupeKey: 'mark', payload: { periodId: 'kameti-1-2' } }))
    await discardFailed()
    expect((await database.syncOperations.toArray()).map((entry) => entry.dedupeKey)).toEqual(['kameti-1-0'])
    expect(await database.periods.toCollection().primaryKeys()).toEqual(['kameti-1-0'])
  })
})
