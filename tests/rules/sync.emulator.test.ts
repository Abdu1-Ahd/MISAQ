// Runs the real sync code (queue, writes, pull) against the Firestore emulator, under the real Rules.
import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { initializeTestEnvironment, type RulesTestEnvironment, assertFails } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, Timestamp } from 'firebase/firestore'
import { database } from '../../src/core/db/database'
import { kametiRepository } from '../../src/core/repository/kametiRepository'
import { discardFailed, processQueue, watchSyncCounts } from '../../src/core/sync/syncEngine'
import { createKameti, joinKameti, markPayment, processFirebaseOperation, saveProfileRemote, savePeriodRemote, startKameti, updateKameti } from '../../src/core/firebase/kametiActions'
import { currentInvite, openInvite } from '../../src/core/firebase/invites'
import { queueOperation } from '../../src/core/sync/intents'
import { startRemoteSync } from '../../src/core/firebase/remoteSync'
import type { Kameti, Period } from '../../src/types/kameti'
import type { UserId } from '../../src/types/common'

const holder = vi.hoisted(() => ({ db: undefined as unknown }))
vi.mock('../../src/core/firebase/firestore', () => ({
  get firestore() {
    return holder.db
  },
}))

const MANAGER = 'manager-uid' as UserId
const ALI = 'ali-uid' as UserId
const LATE = 'late-joiner-uid' as UserId

let testEnv: RulesTestEnvironment
let stop: Array<() => void> = []

const NOW = '2026-01-01T00:00:00.000Z'
const server = (overrides: Record<string, unknown> = {}) => ({
  name: 'Family Committee',
  managerId: MANAGER,
  amount: 10000,
  frequencyValue: 1,
  frequencyUnit: 'months',
  memberCap: 5,
  memberIds: [MANAGER, ALI, LATE],
  memberOrder: [],
  memberNames: { [MANAGER]: 'Manager', [ALI]: 'Ali', [LATE]: 'Late' },
  status: 'processing',
  version: 1,
  schemaVersion: 1,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
})

/** The Manager's phone copy, taken before LATE joined. */
const stale = (overrides: Partial<Kameti> = {}): Kameti => ({
  id: 'k1' as Kameti['id'],
  name: 'Family Committee',
  managerId: MANAGER,
  amount: 10000,
  frequencyValue: 1,
  frequencyUnit: 'months',
  memberCap: 5,
  memberIds: [MANAGER, ALI],
  memberOrder: [MANAGER, ALI],
  memberNames: { [MANAGER]: 'Manager', [ALI]: 'Ali' },
  status: 'processing',
  updatedAt: NOW,
  version: 1,
  schemaVersion: 1,
  createdAt: NOW,
  ...overrides,
})

const seed = (id: string, data: Record<string, unknown>) =>
  testEnv.withSecurityRulesDisabled(async (ctx) => void (await setDoc(doc(ctx.firestore(), 'kametis', id), data)))
const patch = (id: string, data: Record<string, unknown>) =>
  testEnv.withSecurityRulesDisabled(async (ctx) => void (await updateDoc(doc(ctx.firestore(), 'kametis', id), data)))

async function serverKameti() {
  let data: Record<string, unknown> | undefined
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    data = (await getDoc(doc(ctx.firestore(), 'kametis', 'k1'))).data()
  })
  return data!
}

const signIn = (uid: string) => (holder.db = testEnv.authenticatedContext(uid).firestore())
const flush = () => processQueue(processFirebaseOperation)
const localName = async (id: string) => (await database.kametis.get(id))?.name

beforeAll(async () => {
  // Own project id: the rules tests clear "demo-misaq" while this file runs.
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-misaq-sync',
    firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
beforeEach(async () => {
  await testEnv.clearFirestore()
  await database.delete()
  await database.open()
})
afterEach(() => {
  for (const unsubscribe of stop) unsubscribe()
  stop = []
})
afterAll(async () => {
  await testEnv.cleanup()
})

describe('manager updates from a stale copy', () => {
  it('keeps a member who joined since the Manager last synced', async () => {
    await seed('k1', server())
    signIn(MANAGER)
    await kametiRepository.saveWithSync(stale({ name: 'Renamed' }), 'updateKameti')
    expect(await flush()).toEqual({ synced: 1, failed: 0 })
    expect(await serverKameti()).toMatchObject({ name: 'Renamed', memberIds: [MANAGER, ALI, LATE], memberNames: { [LATE]: 'Late' } })
  })

  it('removes only the chosen member, even when a later edit is queued before syncing', async () => {
    await seed('k1', server())
    signIn(MANAGER)
    const without = stale({ memberIds: [MANAGER], memberOrder: [MANAGER], memberNames: { [MANAGER]: 'Manager' } })
    await kametiRepository.saveWithSync(without, 'updateKameti', { [ALI]: null })
    await kametiRepository.saveWithSync({ ...without, name: 'Renamed' }, 'updateKameti')
    expect(await flush()).toEqual({ synced: 1, failed: 0 })
    const result = await serverKameti()
    expect(result.memberIds).toEqual([MANAGER, LATE])
    expect(result.memberNames).toEqual({ [MANAGER]: 'Manager', [LATE]: 'Late' })
    expect(result.name).toBe('Renamed')
  })
})

describe('manager edits from an out-of-date phone', () => {
  it('keeps the newer amount another device set, and renames', async () => {
    await database.kametis.put(stale())
    await seed('k1', server({ amount: 20000 }))
    signIn(MANAGER)
    await kametiRepository.saveWithSync(stale({ name: 'Renamed' }), 'updateKameti')
    expect(await flush()).toEqual({ synced: 1, failed: 0 })
    expect(await serverKameti()).toMatchObject({ name: 'Renamed', amount: 20000 })
  })

  it('still sends a change queued by the previous app version, without its status', async () => {
    await seed('k1', server({ status: 'active', memberOrder: [MANAGER, ALI, LATE] }))
    signIn(MANAGER)
    await queueOperation('updateKameti', 'k1', 'updateKameti:k1:completed', { kameti: stale({ name: 'Old build', status: 'completed' }) })
    expect(await flush()).toEqual({ synced: 1, failed: 0 })
    expect(await serverKameti()).toMatchObject({ name: 'Old build', status: 'active' })
  })
})

describe('invite links', () => {
  it('lets the holder preview and join, and turns the link off when a member is removed', async () => {
    await seed('k1', server({ memberIds: [MANAGER], memberNames: { [MANAGER]: 'Manager' } }))
    signIn(MANAGER)
    const token = await currentInvite('k1', MANAGER)
    expect(await currentInvite('k1', MANAGER)).toBe(token)

    signIn(ALI)
    expect(await openInvite(token, ALI)).toMatchObject({ name: 'Family Committee' })
    await joinKameti('k1' as Kameti['id'], ALI, 'Ali')

    signIn(MANAGER)
    await kametiRepository.saveWithSync(stale({ memberIds: [MANAGER], memberOrder: [MANAGER] }), 'updateKameti', { [ALI]: null })
    expect(await flush()).toEqual({ synced: 1, failed: 0 })
    signIn(ALI)
    expect(await openInvite(token, ALI)).toBeUndefined()
    signIn(MANAGER)
    expect(await currentInvite('k1', MANAGER)).not.toBe(token)
  })

  it('makes an 8-letter code, which another organiser cannot write over', async () => {
    await seed('k1', server({ memberIds: [MANAGER], memberNames: { [MANAGER]: 'Manager' } }))
    await seed('k2', server({ managerId: ALI }))
    signIn(MANAGER)
    const token = await currentInvite('k1', MANAGER)
    expect(token).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)

    signIn(ALI)
    const stolen = { kametiId: 'k2', createdBy: ALI, status: 'active', createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 86_400_000) }
    await assertFails(setDoc(doc(testEnv.authenticatedContext(ALI).firestore(), 'invites', token), stolen))
    expect(await openInvite(token, ALI)).toMatchObject({ name: 'Family Committee' })
  })

  it('still opens an older long link, and makes a short code beside it', async () => {
    const old = 'b3BlbmVkLWxvbmctYWdv_x1'
    await seed('k1', server({ memberIds: [MANAGER], memberNames: { [MANAGER]: 'Manager' } }))
    await testEnv.withSecurityRulesDisabled(async (ctx) => void (await setDoc(doc(ctx.firestore(), 'invites', old), { kametiId: 'k1', createdBy: MANAGER, status: 'active', createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 86_400_000) })))
    signIn(MANAGER)
    expect(await currentInvite('k1', MANAGER)).toHaveLength(8)
    signIn(ALI)
    expect(await openInvite(old, ALI)).toMatchObject({ name: 'Family Committee' })
  })

  it('turns the link off even when the removal itself then fails, and a retry finishes it', async () => {
    await seed('k1', server({ memberCap: 200 })) // refused by the Rules on any Manager update
    signIn(MANAGER)
    const token = await currentInvite('k1', MANAGER)
    await expect(updateKameti(stale(), {}, { [ALI]: null })).rejects.toThrow()
    await testEnv.withSecurityRulesDisabled(async (ctx) => expect((await getDoc(doc(ctx.firestore(), 'invites', token))).data()?.status).toBe('revoked'))
    await patch('k1', { memberCap: 5 })
    await updateKameti(stale(), {}, { [ALI]: null })
    expect((await serverKameti()).memberIds).toEqual([MANAGER, LATE])
  })
})

describe('a Start the roster has moved past', () => {
  it('says why, so the organiser knows to discard and start again', async () => {
    const profile = (id: UserId) => ({ id, displayName: 'Someone', email: 'a@x.pk', phone: '+923001234567', onboardingComplete: true, createdAt: NOW, updatedAt: NOW })
    const id = 'k1' as Kameti['id']
    signIn(MANAGER)
    await saveProfileRemote(profile(MANAGER))
    await createKameti(stale({ memberIds: [MANAGER], memberCap: 3 }))
    const token = await currentInvite(id, MANAGER)
    signIn(ALI)
    await saveProfileRemote(profile(ALI))
    await openInvite(token, ALI)
    await joinKameti(id, ALI, 'Ali')
    signIn(MANAGER)
    await expect(startKameti(id, [MANAGER], NOW, 1)).rejects.toThrow('Someone joined or left')
  })
})

describe('every write the app makes', () => {
  it('is accepted by the Rules', async () => {
    const profile = (id: UserId) => ({ id, displayName: 'Someone', email: 'a@x.pk', phone: '+923001234567', onboardingComplete: true, createdAt: NOW, updatedAt: NOW })
    const id = 'k1' as Kameti['id']
    signIn(MANAGER)
    await saveProfileRemote(profile(MANAGER))
    await saveProfileRemote({ ...profile(MANAGER), displayName: 'Manager' })
    await createKameti(stale({ memberIds: [], memberNames: undefined, memberCap: 2 }))
    await updateKameti(stale(), { name: 'Renamed', amount: 500, frequencyValue: 1, frequencyUnit: 'weeks', memberCap: 3, managerName: 'Boss' }, { [MANAGER]: 'Boss' })
    const token = await currentInvite(id, MANAGER)
    signIn(ALI)
    await saveProfileRemote(profile(ALI))
    await openInvite(token, ALI)
    await joinKameti(id, ALI, 'Ali')
    await saveProfileRemote({ ...profile(ALI), displayName: 'Ali Khan' })
    signIn(MANAGER)
    await startKameti(id, [MANAGER, ALI], NOW, 2)
    const turn: Period = {
      id: 'k1-0' as Period['id'], kametiId: id, periodIndex: 0, turnHolderUid: MANAGER, managerId: MANAGER, memberIds: [MANAGER, ALI],
      startDate: NOW, endDate: NOW, createdAt: NOW, payments: { [MANAGER]: { status: 'pending' }, [ALI]: { status: 'pending' } },
    }
    await savePeriodRemote(turn) // older builds send no amount
    await savePeriodRemote({ ...turn, id: 'k1-1' as Period['id'], periodIndex: 1, amount: 500 })
    await markPayment(id, turn.id, ALI, 'paid', MANAGER)
    await markPayment(id, turn.id, ALI, 'pending', MANAGER)
    await updateKameti(stale({ status: 'active' }), { deleted: false }, { [ALI]: null })
    await createKameti(stale({ id: 'k2' as Kameti['id'], renewedFrom: id, memberIds: [MANAGER], memberCap: 2 }))
    expect((await serverKameti()).memberIds).toEqual([MANAGER])
  })
})

describe('after Start', () => {
  const order = [MANAGER, ALI, LATE]
  const started = () => seed('k1', server({ status: 'active', memberCap: 3, memberOrder: order, version: 2 }))
  const period = (read: (data: Record<string, unknown>) => void) =>
    testEnv.withSecurityRulesDisabled(async (ctx) => read((await getDoc(doc(ctx.firestore(), 'kametis', 'k1', 'periods', 'k1-0'))).data()!))
  const local: Period = {
    id: 'k1-0' as Period['id'], kametiId: 'k1' as Period['kametiId'], periodIndex: 0, turnHolderUid: MANAGER, managerId: MANAGER, memberIds: order,
    amount: 10000, startDate: NOW, endDate: NOW, createdAt: NOW, payments: Object.fromEntries(order.map((uid) => [uid, { status: 'pending' as const }])),
  }

  it('records payments with history, and removing a member keeps their past record', async () => {
    await started()
    signIn(MANAGER)
    await savePeriodRemote(local)
    await markPayment('k1' as Kameti['id'], local.id, LATE, 'paid', MANAGER)
    const without = stale({ status: 'active', version: 2, memberCap: 2, memberIds: [MANAGER, ALI], memberOrder: [MANAGER, ALI] })
    await kametiRepository.saveWithSync(without, 'updateKameti', { [LATE]: null })
    expect(await flush()).toEqual({ synced: 1, failed: 0 })
    expect(await serverKameti()).toMatchObject({ memberIds: [MANAGER, ALI], memberOrder: [MANAGER, ALI], memberCap: 2 })
    await period((data) => {
      expect(data.memberIds).toEqual([MANAGER, ALI])
      expect(data.payments).toMatchObject({ [LATE]: { status: 'paid' } })
      expect(data.history).toMatchObject([{ uid: LATE, status: 'paid', by: MANAGER }])
    })
  })

  it('takes a Kameti already running: a past date, then past turns paid in one write', async () => {
    const past = '2025-11-01T00:00:00.000Z'
    await seed('k1', server({ memberCap: 3 }))
    signIn(MANAGER)
    await updateKameti(stale(), { firstTurnDate: past })
    await startKameti('k1' as Kameti['id'], order, past, 3)
    await savePeriodRemote({ ...local, startDate: past, endDate: '2025-12-01T00:00:00.000Z', createdAt: past })
    await markPayment('k1' as Kameti['id'], local.id, order, 'paid', MANAGER)
    await period((data) => {
      expect(data.payments).toMatchObject({ [ALI]: { status: 'paid' }, [LATE]: { status: 'paid' } })
      expect(data.history).toHaveLength(3)
    })
    const kameti = doc(holder.db as never, 'kametis', 'k1')
    await assertFails(updateDoc(kameti, { firstTurnDate: Timestamp.fromDate(new Date()), version: 4, updatedAt: serverTimestamp() }))
    signIn(ALI)
    await assertFails(markPayment('k1' as Kameti['id'], local.id, order, 'pending', ALI))
  })

  it('starts in the order the Manager chose, and a renewal brings the same people', async () => {
    await seed('k1', server())
    signIn(MANAGER)
    const chosen = [LATE, MANAGER, ALI]
    await kametiRepository.saveWithSync(stale({ status: 'active', memberIds: order, memberOrder: chosen, firstTurnDate: NOW, startedAt: NOW, memberCap: 3, version: 2 }), 'startKameti')
    expect(await flush()).toEqual({ synced: 1, failed: 0 })
    expect((await serverKameti()).memberOrder).toEqual(chosen)
    const renewal = stale({ id: 'k3' as Kameti['id'], renewedFrom: 'k1', memberIds: chosen, memberOrder: chosen, memberCap: 3 })
    await kametiRepository.saveWithSync(renewal, 'createKameti')
    expect(await flush()).toEqual({ synced: 1, failed: 0 })
  })

  it('does not upload turns when Start is refused because someone had just joined', async () => {
    await seed('k1', server())
    signIn(MANAGER)
    await kametiRepository.saveWithSync(stale({ status: 'active', firstTurnDate: NOW, startedAt: NOW, memberCap: 2, version: 2 }), 'startKameti')
    await queueOperation('savePeriod', 'k1', 'savePeriod:k1-0', { period: { ...local, memberIds: [MANAGER, ALI] } })
    expect(await flush()).toEqual({ synced: 0, failed: 1 })
    await period((data) => expect(data).toBeUndefined())
  })
})

describe('pulling server data', () => {
  it('keeps the local copy when a server document cannot be read', async () => {
    await seed('k1', server())
    await seed('k2', server({ name: 'Other' }))
    signIn(ALI)
    stop.push(startRemoteSync(ALI))
    await vi.waitFor(async () => expect(await localName('k1')).toBe('Family Committee'), { timeout: 5000 })
    await patch('k1', { [`memberNames.${LATE}`]: 42 })
    await patch('k2', { name: 'Other, renamed' }) // arrives after the bad write
    await vi.waitFor(async () => expect(await localName('k2')).toBe('Other, renamed'), { timeout: 5000 })
    // A later snapshot being applied means the one with the bad document is done with.
    await patch('k2', { name: 'Other, again' })
    await vi.waitFor(async () => expect(await localName('k2')).toBe('Other, again'), { timeout: 5000 })
    expect(await localName('k1')).toBe('Family Committee')
  })

  it('does not overwrite a change that failed to sync, until it is discarded', async () => {
    await seed('k1', server())
    signIn(MANAGER)
    stop.push(watchSyncCounts())
    // Lowering the cap below the real roster is rejected by the Rules.
    await kametiRepository.saveWithSync(stale({ name: 'Mine', memberCap: 2 }), 'updateKameti')
    expect(await flush()).toEqual({ synced: 0, failed: 1 })
    stop.push(startRemoteSync(MANAGER))
    await seed('k2', server({ name: 'Other' }))
    await vi.waitFor(async () => expect(await localName('k2')).toBe('Other'), { timeout: 5000 })
    expect(await localName('k1')).toBe('Mine')

    await discardFailed()
    await vi.waitFor(async () => expect(await localName('k1')).toBe('Family Committee'), { timeout: 5000 })
  })
})
