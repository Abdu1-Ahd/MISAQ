import { beforeEach, describe, expect, it, vi } from 'vitest'
import { database } from '../../src/core/db/database'
import { claimOperation, enqueue, pendingOperations } from '../../src/core/sync/syncQueue'
import { processQueue, startSyncLoop } from '../../src/core/sync/syncEngine'
import { toAppError, isRetryableAppError } from '../../src/core/errors/errorMapping'
import type { SyncOperation } from '../../src/core/sync/sync.types'

const operation = (overrides: Partial<SyncOperation>): SyncOperation => ({
  id: crypto.randomUUID() as SyncOperation['id'],
  type: 'markPayment',
  aggregateId: 'kameti-1' as SyncOperation['aggregateId'],
  dedupeKey: 'markPayment:period-0:user-1',
  payload: { kametiId: 'kameti-1', periodId: 'period-0', uid: 'user-1', status: 'paid' },
  localVersion: 2,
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

describe('syncQueue', () => {
  it('coalesces repeated operations with the same dedupe key to the latest value', async () => {
    await enqueue(operation({ payload: { status: 'pending' } }))
    await enqueue(operation({ payload: { status: 'paid' } }))
    await enqueue(operation({ payload: { status: 'pending' } }))
    const pending = await pendingOperations()
    expect(pending).toHaveLength(1)
    expect(pending[0]?.payload).toMatchObject({ status: 'pending' })
  })

  it('keeps different dedupe keys separate', async () => {
    await enqueue(operation({ dedupeKey: 'markPayment:period-0:user-1' }))
    await enqueue(operation({ dedupeKey: 'markPayment:period-0:user-2' }))
    expect(await pendingOperations()).toHaveLength(2)
  })

  it('claims each operation exactly once across concurrent processors', async () => {
    const created = operation({})
    await enqueue(created)
    const [firstClaim, secondClaim] = await Promise.all([
      claimOperation(created.id, new Date().toISOString()),
      claimOperation(created.id, new Date().toISOString()),
    ])
    expect([firstClaim !== undefined, secondClaim !== undefined].filter(Boolean)).toHaveLength(1)
  })

  it('does not return operations whose retry time has not arrived', async () => {
    await enqueue(operation({ retryCount: 1, nextRetryAt: new Date(Date.now() + 60_000).toISOString() }))
    expect(await pendingOperations()).toHaveLength(0)
  })
})

describe('processQueue', () => {
  it('marks operations synced on success', async () => {
    const created = operation({})
    await enqueue(created)
    const result = await processQueue(async () => undefined)
    expect(result.synced).toBe(1)
    expect((await database.syncOperations.get(created.id))?.status).toBe('synced')
  })

  it('retries offline errors and exhausts retries into a failed state', async () => {
    const created = operation({})
    await enqueue(created)
    for (let round = 0; round <= 6; round += 1) {
      const result = await processQueue(async () => {
        const offline = new Error('The backend is temporarily unavailable.')
        ;(offline as Error & { code: string }).code = 'unavailable'
        throw offline
      })
      if (result.failed === 0) break
      const stuck = await database.syncOperations.get(created.id)
      if (stuck?.status === 'failed') break
      // Fast-forward the exponential backoff window before the next round.
      await database.syncOperations.update(created.id, { nextRetryAt: new Date(0).toISOString() })
    }
    const final = await database.syncOperations.get(created.id)
    expect(final?.status).toBe('failed')
    expect(final?.retryCount).toBe(6) // 5 queued retries (MAX_SYNC_RETRIES) + the final fatal attempt
  })

  it('fails fast on non-retryable permission errors without consuming retries blindly', async () => {
    const created = operation({})
    await enqueue(created)
    await processQueue(async () => {
      const error = new Error('Missing or insufficient permissions.')
      ;(error as Error & { code: string }).code = 'permission-denied'
      throw error
    })
    const final = await database.syncOperations.get(created.id)
    expect(final?.status).toBe('failed')
    expect(final?.retryCount).toBe(1)
  })
})

const offlineError = () => Object.assign(new Error('The backend is temporarily unavailable.'), { code: 'unavailable' })

describe('queue order', () => {
  const at = (seconds: number) => new Date(seconds * 1000).toISOString()
  const ran: string[] = []
  const record = async (op: SyncOperation) => {
    ran.push(op.dedupeKey)
    if (op.dedupeKey === 'create') throw offlineError()
  }

  it('holds back later changes to the same Kameti until the earlier one goes through', async () => {
    ran.length = 0
    await enqueue(operation({ dedupeKey: 'create', createdAt: at(1) }))
    await enqueue(operation({ dedupeKey: 'update', createdAt: at(2) }))
    await enqueue(operation({ dedupeKey: 'other', aggregateId: 'kameti-2' as SyncOperation['aggregateId'], createdAt: at(3) }))
    await processQueue(record)
    await processQueue(record) // 'create' is now waiting for its retry time
    expect(ran).toEqual(['create', 'other'])
  })

  it('does not let a second run overtake a change that is still being sent', async () => {
    const order: string[] = []
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const send = async (op: SyncOperation) => {
      if (op.dedupeKey === 'start') await gate
      order.push(op.dedupeKey)
    }
    await enqueue(operation({ dedupeKey: 'start', createdAt: at(1) }))
    const first = processQueue(send)
    await enqueue(operation({ dedupeKey: 'periods', createdAt: at(2) }))
    const second = processQueue(send)
    setTimeout(release, 30)
    await Promise.all([first, second])
    expect(order).toEqual(['start', 'periods'])
  })

  it('retries on its own after the backoff, without waiting for another event', async () => {
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
    vi.stubGlobal('navigator', { onLine: true })
    let attempts = 0
    await enqueue(operation({}))
    const stop = startSyncLoop(async () => {
      attempts += 1
      if (attempts === 1) throw offlineError()
    })
    await vi.waitFor(() => expect(attempts).toBe(2), { timeout: 4000, interval: 100 })
    stop()
    vi.unstubAllGlobals()
  })
})

describe('errorMapping', () => {
  it('maps Firebase error codes to the app taxonomy', () => {
    const denied = new Error('denied')
    ;(denied as Error & { code: string }).code = 'permission-denied'
    expect(toAppError(denied).code).toBe('permission-denied')

    const unavailable = new Error('backend unavailable')
    ;(unavailable as Error & { code: string }).code = 'unavailable'
    expect(toAppError(unavailable).code).toBe('offline')
    expect(isRetryableAppError(toAppError(unavailable))).toBe(true)

    expect(isRetryableAppError(toAppError(denied))).toBe(false)
    expect(isRetryableAppError(toAppError(new Error('mystery')))).toBe(false)
  })
})
