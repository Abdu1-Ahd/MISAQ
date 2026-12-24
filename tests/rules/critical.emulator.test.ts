// Critical server behaviour: real sync code against the emulator under the real Rules. IDs match docs/TEST-REPORT.md.
import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { Timestamp, doc, getDoc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { database } from '../../src/core/db/database'
import { kametiRepository } from '../../src/core/repository/kametiRepository'
import { periodRepository } from '../../src/core/repository/periodRepository'
import { userRepository } from '../../src/core/repository/userRepository'
import { processQueue } from '../../src/core/sync/syncEngine'
import { joinKameti, processFirebaseOperation } from '../../src/core/firebase/kametiActions'
import { currentInvite, openInvite } from '../../src/core/firebase/invites'
import { startRemoteSync } from '../../src/core/firebase/remoteSync'
import type { Kameti } from '../../src/types/kameti'
import type { UserId } from '../../src/types/common'

const holder = vi.hoisted(() => ({ db: undefined as unknown }))
vi.mock('../../src/core/firebase/firestore', () => ({
  get firestore() {
    return holder.db
  },
}))

const MANAGER = 'manager-uid' as UserId
const ALI = 'ali-uid' as UserId
const SARA = 'sara-uid' as UserId
const ID = 'k1' as Kameti['id']

let testEnv: RulesTestEnvironment
let stop: Array<() => void> = []

const local = (overrides: Partial<Kameti> = {}): Kameti => ({
  id: ID,
  name: 'Family Committee',
  managerId: MANAGER,
  amount: 10000,
  frequencyValue: 1,
  frequencyUnit: 'months',
  memberCap: 3,
  memberIds: [MANAGER],
  memberOrder: [MANAGER],
  memberNames: { [MANAGER]: 'Manager' },
  status: 'processing',
  updatedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  schemaVersion: 1,
  ...overrides,
})

const server = (overrides: Record<string, unknown> = {}) => {
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = local()
  return { ...rest, memberOrder: [], createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...overrides }
}

const admin = async <T>(work: (db: ReturnType<ReturnType<RulesTestEnvironment['unauthenticatedContext']>['firestore']>) => Promise<T>) => {
  let result!: T
  await testEnv.withSecurityRulesDisabled(async (ctx) => void (result = await work(ctx.firestore())))
  return result
}
const read = (...path: string[]) => admin(async (db) => (await getDoc(doc(db, 'kametis', ...path))).data())
const signIn = (uid: string) => (holder.db = testEnv.authenticatedContext(uid).firestore())
const flush = () => processQueue(processFirebaseOperation, new Date(Date.now() + 60_000))

async function createAndInvite(overrides: Partial<Kameti> = {}) {
  signIn(MANAGER)
  await kametiRepository.saveWithSync(local(overrides), 'createKameti')
  expect(await flush()).toEqual({ synced: 1, failed: 0 })
  return currentInvite(ID, MANAGER)
}

async function join(token: string, uid: UserId, name: string) {
  signIn(uid)
  await openInvite(token, uid)
  await joinKameti(ID, uid, name)
}

const startNow = (order: UserId[], firstTurnDate: string) =>
  local({ status: 'active', memberIds: order, memberOrder: order, memberCap: order.length, firstTurnDate, startedAt: firstTurnDate, version: 2 })

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-misaq-critical',
    firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
beforeEach(async () => {
  await testEnv.clearFirestore()
  // Emptied, not deleted: a stopped listener may still be writing, and deleting would close the database under it.
  await Promise.all(database.tables.map((table) => table.clear()))
})
afterEach(() => {
  for (const unsubscribe of stop) unsubscribe()
  stop = []
})
afterAll(async () => {
  await testEnv.cleanup()
})

describe('LIF — whole life of a Kameti', () => {
  it.each([
    ['LIF-01 Manager is a member', [MANAGER, ALI, SARA], [MANAGER]],
    ['LIF-02 Manager is not a member', [ALI, SARA], [] as UserId[]],
  ])('%s: create, invite, join, start, record, finish', async (_, order, initial) => {
    const token = await createAndInvite({ memberIds: initial, memberOrder: initial, memberCap: order.length })
    if (order.includes(ALI)) await join(token, ALI, 'Ali')
    await join(token, SARA, 'Sara')

    signIn(MANAGER)
    // Started long ago, so every turn has ended: records are backfilled; completion is never stored.
    const started = startNow(order, '2025-01-01T00:00:00.000Z')
    await kametiRepository.saveWithSync(started, 'startKameti')
    await periodRepository.ensurePeriods(started, new Date())
    await periodRepository.setPayment(ID, 'k1-0' as never, SARA, 'paid', 2)
    expect((await flush()).failed).toBe(0)

    expect(await read(ID)).toMatchObject({ status: 'active' })
    expect(await read(ID, 'periods', 'k1-0')).toMatchObject({ payments: { [SARA]: { status: 'paid', updatedBy: MANAGER } } })
  })
})

describe('INV — joining', () => {
  it('INV-01 two people racing for the last place: exactly one gets it', async () => {
    const token = await createAndInvite({ memberCap: 2 })
    const dbs = [ALI, SARA].map((uid) => ({ uid, db: signIn(uid) }))
    for (const { uid, db } of dbs) {
      holder.db = db
      await openInvite(token, uid)
    }
    const attempts = dbs.map(({ uid, db }) => {
      holder.db = db
      return joinKameti(ID, uid, uid)
    })
    const results = await Promise.allSettled(attempts)
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect((await read(ID))!.memberIds).toHaveLength(2)
  })

  it('INV-02 an expired link opens nothing', async () => {
    await admin(async (db) => {
      await setDoc(doc(db, 'kametis', ID), server())
      await setDoc(doc(db, 'invites', 'old-token'), { kametiId: ID, createdBy: MANAGER, status: 'active', createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() - 1000) })
    })
    signIn(ALI)
    expect(await openInvite('old-token', ALI)).toBeUndefined()
  })

  it('INV-03 a link opened after Start reports "started" and cannot join', async () => {
    const token = await createAndInvite()
    await join(token, ALI, 'Ali')
    signIn(MANAGER)
    await kametiRepository.saveWithSync(startNow([MANAGER, ALI], '2026-01-01T00:00:00.000Z'), 'startKameti')
    expect((await flush()).failed).toBe(0)
    signIn(SARA)
    expect(await openInvite(token, SARA)).toBe('started')
    await expect(joinKameti(ID, SARA, 'Sara')).rejects.toThrow()
  })
})

describe('RPL — a change sent twice (connection dropped before the reply)', () => {
  const replay = async () => {
    await database.syncOperations.toCollection().modify({ status: 'queued' })
    return flush()
  }

  it('RPL-01 Create is harmless the second time', async () => {
    await createAndInvite()
    expect((await replay()).failed).toBe(0)
  })

  it('RPL-02 Start is harmless the second time', async () => {
    const token = await createAndInvite()
    await join(token, ALI, 'Ali')
    signIn(MANAGER)
    await database.syncOperations.clear()
    await kametiRepository.saveWithSync(startNow([MANAGER, ALI], '2026-01-01T00:00:00.000Z'), 'startKameti')
    expect((await flush()).failed).toBe(0)
    expect((await replay()).failed).toBe(0)
  })
})

describe('PRO — rename', () => {
  it('PRO-02 a Manager rename reaches the server before and after Start', async () => {
    const token = await createAndInvite()
    await join(token, ALI, 'Ali')
    signIn(MANAGER)
    const profile = { id: MANAGER, email: 'm@example.com', phone: '+923001234567', onboardingComplete: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' }
    await database.kametis.put(local({ memberIds: [MANAGER, ALI], memberOrder: [MANAGER, ALI], memberNames: { [MANAGER]: 'Manager', [ALI]: 'Ali' } }))
    await userRepository.save({ ...profile, displayName: 'Before Start' })
    expect((await flush()).failed).toBe(0)
    expect(await read(ID)).toMatchObject({ memberIds: [MANAGER, ALI], memberNames: { [MANAGER]: 'Before Start', [ALI]: 'Ali' } })

    const started = startNow([MANAGER, ALI], '2026-01-01T00:00:00.000Z')
    await kametiRepository.saveWithSync({ ...started, memberNames: { [MANAGER]: 'Before Start', [ALI]: 'Ali' } }, 'startKameti')
    expect((await flush()).failed).toBe(0)
    await userRepository.save({ ...profile, displayName: 'After Start' })
    expect((await flush()).failed).toBe(0)
    expect(await read(ID)).toMatchObject({ memberOrder: [MANAGER, ALI], memberNames: { [MANAGER]: 'After Start' } })
  })

  const person = (id: UserId, displayName: string) => ({ id, displayName, email: 'p@example.com', phone: '+923001234567', onboardingComplete: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' })

  it("PRO-03 a member's new name reaches a Kameti they only joined", async () => {
    const token = await createAndInvite()
    await join(token, ALI, 'Ali')
    await database.delete()
    await database.open()
    await userRepository.save(person(ALI, 'Ali Raza'))
    expect((await flush()).failed).toBe(0)
    expect(await read(ID)).toMatchObject({ memberIds: [MANAGER, ALI], memberNames: { [MANAGER]: 'Manager', [ALI]: 'Ali Raza' } })
  })

  it('PRO-04 a Manager who is not a member keeps a name, without becoming a member', async () => {
    await createAndInvite()
    // Stops being a member: the name stays.
    await kametiRepository.saveWithSync(local({ memberIds: [], memberOrder: [], version: 2 }), 'updateKameti', { [MANAGER]: null })
    expect((await flush()).failed).toBe(0)
    expect(await read(ID)).toMatchObject({ memberIds: [], memberNames: { [MANAGER]: 'Manager' } })
    await userRepository.save(person(MANAGER, 'New Name'))
    expect((await flush()).failed).toBe(0)
    expect(await read(ID)).toMatchObject({ memberIds: [], memberNames: { [MANAGER]: 'New Name' } })
  })
})

describe('PUL — what the phone shows after reopening the app', () => {
  /** The phone still holds k1 from last time; a second Kameti proves the pull has run, and `done` that it has dealt with k1. */
  const reopen = async (uid: UserId, k1: Record<string, unknown> | undefined, done: (kept: Kameti | undefined) => void = (kept) => expect(kept).toBeUndefined()) => {
    await database.kametis.put(local({ memberIds: [MANAGER, ALI], memberOrder: [MANAGER, ALI] }))
    await admin(async (db) => {
      if (k1) await setDoc(doc(db, 'kametis', ID), k1)
      await setDoc(doc(db, 'kametis', 'k2'), server({ name: 'Other', memberIds: [uid] }))
    })
    signIn(uid)
    stop.push(startRemoteSync(uid))
    await vi.waitFor(async () => expect(await database.kametis.get('k2')).toBeDefined(), { timeout: 5000 })
    await vi.waitFor(async () => done(await database.kametis.get(ID)), { timeout: 5000 })
    return database.kametis.get(ID)
  }

  it('PUL-03 a Kameti created offline and not yet sent survives reopening', async () => {
    await kametiRepository.saveWithSync(local({ id: 'offline' as Kameti['id'] }), 'createKameti')
    await reopen(MANAGER, undefined)
    expect(await database.kametis.get('offline')).toBeDefined()
  })

  it('PUL-01 a Kameti I was removed from while the app was closed is gone', async () => {
    expect(await reopen(ALI, server())).toBeUndefined()
  })

  it('PUL-02 a Kameti deleted on another device while the app was closed is gone', async () => {
    expect(await reopen(MANAGER, server({ deleted: true }))).toBeUndefined()
  })

  it('PUL-04 a change of mine can be read back before the server has set its time', async () => {
    const warn = vi.spyOn(console, 'warn')
    const before = await reopen(MANAGER, server({ name: 'From the server' }), (kept) => expect(kept?.name).toBe('From the server'))
    await kametiRepository.saveWithSync({ ...before!, name: 'Renamed' }, 'updateKameti')
    expect((await flush()).failed).toBe(0)
    expect(warn.mock.calls.filter(([text]) => String(text).startsWith('Skipping invalid document'))).toEqual([])
    warn.mockRestore()
  })
})

describe('SEC — what the Rules refuse', () => {
  it('SEC-01 a frequency the app cannot read', async () => {
    await admin((db) => setDoc(doc(db, 'kametis', ID), server()))
    const db = testEnv.authenticatedContext(MANAGER).firestore()
    await assertFails(updateDoc(doc(db, 'kametis', ID), { frequencyUnit: 'fortnights', version: increment(1), updatedAt: serverTimestamp() }))
  })

  it('SEC-02 a signed-out read', async () => {
    await admin((db) => setDoc(doc(db, 'kametis', ID), server()))
    await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), 'kametis', ID)))
  })

  it('SEC-03 a member marking their own payment', async () => {
    await admin(async (db) => {
      await setDoc(doc(db, 'kametis', ID), server({ status: 'active', memberIds: [MANAGER, ALI], memberOrder: [MANAGER, ALI] }))
      await setDoc(doc(db, 'kametis', ID, 'periods', 'k1-0'), { managerId: MANAGER, memberIds: [MANAGER, ALI], payments: { [ALI]: { status: 'pending' } } })
    })
    const db = testEnv.authenticatedContext(ALI).firestore()
    await assertFails(updateDoc(doc(db, 'kametis', ID, 'periods', 'k1-0'), { [`payments.${ALI}`]: { status: 'paid' } }))
  })

  it('SEC-04 a member may change their own name and nothing else', async () => {
    await admin((db) => setDoc(doc(db, 'kametis', ID), server({ memberIds: [MANAGER, ALI], memberNames: { [MANAGER]: 'Manager', [ALI]: 'Ali' } })))
    const rename = (uid: string, changes: Record<string, unknown>) => updateDoc(doc(testEnv.authenticatedContext(uid).firestore(), 'kametis', ID), { ...changes, updatedAt: serverTimestamp() })
    await assertFails(rename(ALI, { [`memberNames.${MANAGER}`]: 'Not the Manager' }))
    await assertFails(rename(ALI, { [`memberNames.${ALI}`]: 'Ali', amount: 1 }))
    await assertFails(rename(ALI, { [`memberNames.${ALI}`]: 'x'.repeat(81) }))
    await assertFails(rename(ALI, { [`memberNames.${ALI}`]: 5 }))
    await assertFails(rename(SARA, { [`memberNames.${SARA}`]: 'Outsider' }))
    await assertSucceeds(rename(ALI, { [`memberNames.${ALI}`]: 'Ali Raza' }))
  })
})
