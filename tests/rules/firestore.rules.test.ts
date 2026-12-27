import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'

// Executable SECURITY.md: the role matrix (§1) and field-level validation (§3)
// proven against the real Rules in the Firestore emulator. Run via npm run test:rules.
const MANAGER = 'manager-uid'
const MEMBER = 'member-uid'
const MEMBER_2 = 'member-2-uid'
const MEMBER_3 = 'member-3-uid'
const OUTSIDER = 'outsider-uid'

let testEnv: RulesTestEnvironment

const kametiFixture = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  name: 'Family Committee',
  managerId: MANAGER,
  amount: 10000,
  frequencyValue: 1,
  frequencyUnit: 'months',
  memberCap: 3,
  memberIds: [],
  memberOrder: [],
  status: 'processing',
  version: 1,
  schemaVersion: 1,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
})

const periodFixture = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  kametiId: 'k1',
  periodIndex: 0,
  turnHolderUid: MANAGER,
  managerId: MANAGER,
  memberIds: [MANAGER, MEMBER],
  startDate: new Date(),
  endDate: new Date(),
  payments: {},
  createdAt: serverTimestamp(),
  ...overrides,
})

const dbFor = (uid: string) => testEnv.authenticatedContext(uid).firestore()

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-misaq',
    firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})

beforeEach(async () => {
  await testEnv.clearFirestore()
})

afterAll(async () => {
  await testEnv.cleanup()
})

// Goes through the rules as the manager: only for create-shape tests.
const createKameti = (overrides: Record<string, unknown> = {}) =>
  setDoc(doc(dbFor(MANAGER), 'kametis', 'k1'), kametiFixture(overrides))

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000)

const inviteFixture = (overrides: Record<string, unknown> = {}) => ({
  kametiId: 'k1',
  createdBy: MANAGER,
  status: 'active',
  createdAt: serverTimestamp(),
  expiresAt: inDays(6),
  ...overrides,
})

/** What opening the invite link does: record which invite this user holds. */
async function holdInvite(uid: string, token = 't1', overrides: Record<string, unknown> = {}): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'invites', token), inviteFixture(overrides))
    await setDoc(doc(ctx.firestore(), 'kametis', 'k1', 'joins', uid), { token, createdAt: serverTimestamp() })
  })
}

// Writes any state directly, bypassing the rules, so each test can start from a known document.
async function seedKameti(overrides: Record<string, unknown> = {}): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'kametis', 'k1'), kametiFixture(overrides))
  })
}

describe('users/{uid} picture and phoneShared', () => {
  const profile = (extra: object) => ({ displayName: 'Member', email: 'm@x.pk', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra })

  it('lets the owner save a known picture and the sharing flag, on create and update', async () => {
    const own = doc(dbFor(MEMBER), 'users', MEMBER)
    await assertSucceeds(setDoc(own, profile({ picture: 'hina', phoneShared: true })))
    await assertSucceeds(updateDoc(own, { picture: 'tariq', phoneShared: false, updatedAt: serverTimestamp() }))
  })

  it('refuses an unknown picture, a wrong type and another person', async () => {
    const own = doc(dbFor(MEMBER), 'users', MEMBER)
    await assertFails(setDoc(own, profile({ picture: 'nobody' })))
    await assertFails(setDoc(own, profile({ phoneShared: 'yes' })))
    await assertSucceeds(setDoc(own, profile({})))
    await assertFails(updateDoc(own, { picture: 'nobody', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(dbFor(OUTSIDER), 'users', MEMBER), { picture: 'hina', updatedAt: serverTimestamp() }))
  })
})

describe('users/{uid}', () => {
  it('lets a user read and write only their own profile', async () => {
    await assertSucceeds(setDoc(doc(dbFor(MEMBER), 'users', MEMBER), { displayName: 'Member', email: 'm@x.pk', createdAt: serverTimestamp() }))
    await assertFails(getDoc(doc(dbFor(OUTSIDER), 'users', MEMBER)))
    await assertFails(setDoc(doc(dbFor(OUTSIDER), 'users', MEMBER), { displayName: 'Hijack' }))
  })

  it('rejects profile updates that touch immutable fields', async () => {
    await assertSucceeds(setDoc(doc(dbFor(MEMBER), 'users', MEMBER), { displayName: 'Member', email: 'm@x.pk', createdAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(dbFor(MEMBER), 'users', MEMBER), { displayName: 'Renamed', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(dbFor(MEMBER), 'users', MEMBER), { email: 'evil@x.pk', updatedAt: serverTimestamp() }))
  })

  it('lets only the owner delete their profile', async () => {
    await assertSucceeds(setDoc(doc(dbFor(MEMBER), 'users', MEMBER), { displayName: 'Member', email: 'm@x.pk', createdAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(dbFor(OUTSIDER), 'users', MEMBER)))
    await assertFails(deleteDoc(doc(testEnv.unauthenticatedContext().firestore(), 'users', MEMBER)))
    await assertSucceeds(deleteDoc(doc(dbFor(MEMBER), 'users', MEMBER)))
    // A retry after it has gone is fine too.
    await assertSucceeds(deleteDoc(doc(dbFor(MEMBER), 'users', MEMBER)))
  })

  it('lets only the owner delete their join record, the Manager included', async () => {
    await seedKameti()
    await holdInvite(MEMBER)
    await assertFails(deleteDoc(doc(dbFor(MANAGER), 'kametis', 'k1', 'joins', MEMBER)))
    await assertFails(deleteDoc(doc(dbFor(OUTSIDER), 'kametis', 'k1', 'joins', MEMBER)))
    await assertSucceeds(deleteDoc(doc(dbFor(MEMBER), 'kametis', 'k1', 'joins', MEMBER)))
  })

  it('lets a member read a turn and its change log', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'kametis', 'k1', 'periods', 'k1-0'), { managerId: MANAGER, memberIds: [MEMBER], history: [{ uid: MEMBER, status: 'paid' }] })
    })
    await assertSucceeds(getDoc(doc(dbFor(MEMBER), 'kametis', 'k1', 'periods', 'k1-0')))
    await assertFails(getDoc(doc(dbFor(OUTSIDER), 'kametis', 'k1', 'periods', 'k1-0')))
  })
})

describe('kametis/{id} — create and read', () => {
  it('allows a manager to create a valid processing Kameti and rejects invalid shapes', async () => {
    await assertSucceeds(createKameti())
    await assertSucceeds(setDoc(doc(dbFor(MANAGER), 'kametis', 'k-self'), kametiFixture({ memberIds: [MANAGER], memberNames: { [MANAGER]: 'Manager' } }))) // manager may list themselves
    await assertFails(createKameti({ memberIds: [MEMBER] })) // ...but nobody else
    await assertFails(createKameti({ memberIds: [MANAGER, MEMBER] }))
    await assertFails(createKameti({ memberOrder: [MANAGER] })) // order is only set at start
    await assertFails(createKameti({ status: 'active' }))
    await assertFails(createKameti({ memberCap: 200 }))
  })

  it('permits manager and member reads, denies outsiders', async () => {
    await seedKameti({ memberIds: [MEMBER], memberOrder: [MEMBER], status: 'active', version: 2 })
    await assertSucceeds(getDoc(doc(dbFor(MANAGER), 'kametis', 'k1')))
    await assertSucceeds(getDoc(doc(dbFor(MEMBER), 'kametis', 'k1')))
    await assertFails(getDoc(doc(dbFor(OUTSIDER), 'kametis', 'k1')))
  })

  it('lets an invite holder fetch a Kameti that is still collecting members, but never list', async () => {
    await seedKameti()
    await assertFails(getDoc(doc(dbFor(OUTSIDER), 'kametis', 'k1'))) // knowing the id is not enough
    await holdInvite(OUTSIDER)
    await assertSucceeds(getDoc(doc(dbFor(OUTSIDER), 'kametis', 'k1')))
    await assertFails(getDocs(query(collection(dbFor(OUTSIDER), 'kametis'), where('memberIds', 'array-contains', MEMBER))))
    await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), 'kametis', 'k1')))
    await assertSucceeds(updateDoc(doc(dbFor(MANAGER), 'kametis', 'k1'), { status: 'active', memberOrder: [], version: 2, updatedAt: serverTimestamp() }))
    await assertFails(getDoc(doc(dbFor(OUTSIDER), 'kametis', 'k1'))) // started: members only
  })

  it('lets members and managers list their own Kametis', async () => {
    await seedKameti({ memberIds: [MEMBER], memberOrder: [MEMBER], status: 'active', version: 2 })
    await assertSucceeds(getDocs(query(collection(dbFor(MEMBER), 'kametis'), where('memberIds', 'array-contains', MEMBER))))
    await assertSucceeds(getDocs(query(collection(dbFor(MANAGER), 'kametis'), where('managerId', '==', MANAGER))))
  })
})

describe('kametis/{id} — manager updates and joins', () => {
  it('requires the version increment and rejects field forgeries on manager updates', async () => {
    await seedKameti()
    await assertSucceeds(updateDoc(doc(dbFor(MANAGER), 'kametis', 'k1'), { name: 'Renamed', version: 2, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(dbFor(MANAGER), 'kametis', 'k1'), { name: 'No bump', version: 2, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(dbFor(MANAGER), 'kametis', 'k1'), { name: 'Steal', managerId: OUTSIDER, version: 2, updatedAt: serverTimestamp() }))
  })

  it('enforces the join contract: self-append, exactly one, within cap', async () => {
    await seedKameti({ memberCap: 2 })
    for (const uid of [MEMBER, MEMBER_2, MEMBER_3]) await holdInvite(uid)
    const join = (uid: string, memberIds: string[]) =>
      updateDoc(doc(dbFor(uid), 'kametis', 'k1'), { memberIds, updatedAt: serverTimestamp() })
    await assertSucceeds(join(MEMBER, [MEMBER]))
    await assertFails(join(MEMBER, [MEMBER, MEMBER])) // duplicate append
    await assertSucceeds(join(MEMBER_2, [MEMBER, MEMBER_2]))
    await assertFails(join(MEMBER_3, [MEMBER, MEMBER_2, MEMBER_3])) // cap reached
  })

  it('lets a joiner add only their own display name', async () => {
    await seedKameti({ memberIds: [MEMBER], memberNames: { [MEMBER]: 'Member' } })
    await holdInvite(MEMBER_2)
    const join = (names: Record<string, string>) =>
      updateDoc(doc(dbFor(MEMBER_2), 'kametis', 'k1'), { memberIds: [MEMBER, MEMBER_2], memberNames: names, updatedAt: serverTimestamp() })
    await assertFails(join({ [MEMBER]: 'Renamed by someone else', [MEMBER_2]: 'Two' }))
    await assertSucceeds(join({ [MEMBER]: 'Member', [MEMBER_2]: 'Two' }))
  })

  it('rejects a joiner name that would make the Kameti unreadable for everyone else', async () => {
    await seedKameti()
    await holdInvite(MEMBER)
    const join = (name: unknown) =>
      updateDoc(doc(dbFor(MEMBER), 'kametis', 'k1'), { memberIds: [MEMBER], [`memberNames.${MEMBER}`]: name, updatedAt: serverTimestamp() })
    await assertFails(join(42))
    await assertFails(join({ first: 'A' }))
    await assertFails(join(''))
    await assertFails(join('x'.repeat(81)))
    await assertSucceeds(join('x'.repeat(80)))
  })

  it('lets the manager edit settings, change the cap within bounds, and soft-delete', async () => {
    await seedKameti()
    const edit = (version: number, fields: Record<string, unknown>) =>
      updateDoc(doc(dbFor(MANAGER), 'kametis', 'k1'), { ...fields, version, updatedAt: serverTimestamp() })
    await assertSucceeds(edit(2, { memberCap: 5, amount: 20000 }))
    await assertFails(edit(3, { memberCap: 1 }))
    await assertFails(edit(3, { memberCap: 101 }))
    await assertSucceeds(edit(3, { deleted: true }))
    await assertFails(updateDoc(doc(dbFor(MEMBER), 'kametis', 'k1'), { deleted: true, updatedAt: serverTimestamp() }))
  })

  it('allows deleting only while processing (PRD F-40)', async () => {
    await seedKameti({ status: 'active', version: 2 })
    const edit = (fields: Record<string, unknown>) =>
      updateDoc(doc(dbFor(MANAGER), 'kametis', 'k1'), { ...fields, version: 3, updatedAt: serverTimestamp() })
    await assertFails(edit({ deleted: true }))
    await assertFails(edit({ status: 'processing' })) // no rewinding to get around it
    await assertSucceeds(edit({ name: 'Renamed', deleted: false })) // the client always sends deleted
  })

  it('rejects joins that smuggle extra field changes', async () => {
    await seedKameti()
    await assertFails(
      updateDoc(doc(dbFor(MEMBER), 'kametis', 'k1'), { memberIds: [MEMBER], name: 'Hijacked', updatedAt: serverTimestamp() }),
    )
  })

  it('denies joins once the Kameti has started', async () => {
    await seedKameti({ status: 'active' })
    await assertFails(updateDoc(doc(dbFor(MEMBER), 'kametis', 'k1'), { memberIds: [MEMBER], updatedAt: serverTimestamp() }))
  })
})

describe('invites (PRD F-42)', () => {
  const join = () => updateDoc(doc(dbFor(MEMBER), 'kametis', 'k1'), { memberIds: [MEMBER], updatedAt: serverTimestamp() })
  const record = (uid: string, token: string) => setDoc(doc(dbFor(uid), 'kametis', 'k1', 'joins', uid), { token, createdAt: serverTimestamp() })

  it('lets only the Manager create an invite, for at most 7 days, and only revoke it', async () => {
    await seedKameti()
    await assertSucceeds(setDoc(doc(dbFor(MANAGER), 'invites', 't1'), inviteFixture()))
    await assertFails(setDoc(doc(dbFor(OUTSIDER), 'invites', 't2'), inviteFixture({ createdBy: OUTSIDER })))
    await assertFails(setDoc(doc(dbFor(MANAGER), 'invites', 't3'), inviteFixture({ expiresAt: inDays(8) })))
    await assertSucceeds(getDocs(query(collection(dbFor(MANAGER), 'invites'), where('createdBy', '==', MANAGER), where('kametiId', '==', 'k1'))))
    await assertFails(getDocs(collection(dbFor(OUTSIDER), 'invites')))
    await assertFails(updateDoc(doc(dbFor(MANAGER), 'invites', 't1'), { expiresAt: inDays(7) }))
    await assertSucceeds(updateDoc(doc(dbFor(MANAGER), 'invites', 't1'), { status: 'revoked' }))
    await assertFails(updateDoc(doc(dbFor(MANAGER), 'invites', 't1'), { status: 'active' }))
  })

  it('refuses to join without a live invite for this Kameti', async () => {
    await seedKameti()
    await assertFails(join()) // no invite at all
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'invites', 'expired'), inviteFixture({ expiresAt: inDays(-1) }))
      await setDoc(doc(ctx.firestore(), 'invites', 'revoked'), inviteFixture({ status: 'revoked' }))
      await setDoc(doc(ctx.firestore(), 'invites', 'elsewhere'), inviteFixture({ kametiId: 'k2' }))
      await setDoc(doc(ctx.firestore(), 'invites', 'good'), inviteFixture())
    })
    for (const token of ['missing', 'expired', 'revoked', 'elsewhere']) await assertFails(record(MEMBER, token))
    await assertFails(setDoc(doc(dbFor(OUTSIDER), 'kametis', 'k1', 'joins', MEMBER), { token: 'good', createdAt: serverTimestamp() }))
    await assertSucceeds(record(MEMBER, 'good'))
    await assertSucceeds(join())
  })

  it('stops working for someone who already opened it once it is revoked', async () => {
    await seedKameti()
    await holdInvite(MEMBER, 't1', { status: 'revoked' })
    await assertFails(getDoc(doc(dbFor(MEMBER), 'kametis', 'k1')))
    await assertFails(join())
  })

  it('does not allow joining a deleted Kameti', async () => {
    await seedKameti({ deleted: true })
    await holdInvite(MEMBER)
    await assertFails(join())
  })
})

describe('records cannot be rewritten', () => {
  const edit = (fields: Record<string, unknown>) =>
    updateDoc(doc(dbFor(MANAGER), 'kametis', 'k1'), { ...fields, version: 3, updatedAt: serverTimestamp() })
  const started = { memberIds: [MANAGER, MEMBER, MEMBER_2], memberOrder: [MANAGER, MEMBER, MEMBER_2], status: 'active', version: 2 }

  it('never lets the Manager add someone', async () => {
    await seedKameti({ memberIds: [MEMBER], version: 2 })
    await assertFails(edit({ memberIds: [MEMBER, OUTSIDER] }))
    await assertSucceeds(edit({ memberIds: [MANAGER, MEMBER] })) // except themselves, before Start
  })

  it('starts only with a turn order that lists exactly the members', async () => {
    await seedKameti({ memberIds: [MEMBER, MEMBER_2], version: 2 })
    await assertFails(edit({ status: 'active', memberOrder: [MEMBER] }))
    await assertFails(edit({ status: 'active', memberOrder: [MEMBER, OUTSIDER] }))
    await assertSucceeds(edit({ status: 'active', memberOrder: [MEMBER_2, MEMBER] }))
  })

  it('locks the order after Start, apart from removing a member', async () => {
    await seedKameti(started)
    await assertFails(edit({ memberOrder: [MEMBER, MANAGER, MEMBER_2] }))
    await assertFails(edit({ memberIds: [MANAGER, MEMBER_2], memberOrder: [MEMBER_2, MANAGER] }))
    await assertFails(edit({ frequencyUnit: 'weeks' }))
    await assertSucceeds(edit({ memberIds: [MANAGER, MEMBER_2], memberOrder: [MANAGER, MEMBER_2], memberCap: 2 }))
  })

  it('keeps period dates and payment records, and lets history only grow', async () => {
    await seedKameti(started)
    const period = doc(dbFor(MANAGER), 'kametis', 'k1', 'periods', 'k1-0')
    const entry = { uid: MEMBER, status: 'paid', at: new Date().toISOString(), by: MANAGER }
    await assertSucceeds(setDoc(period, periodFixture({ payments: { [MEMBER]: { status: 'pending' } } })))
    await assertSucceeds(updateDoc(period, { [`payments.${MEMBER}`]: { status: 'paid' }, history: arrayUnion(entry) }))
    await assertFails(updateDoc(period, { payments: {} }))
    await assertFails(updateDoc(period, { history: [] }))
    await assertFails(updateDoc(period, { startDate: new Date(0).toISOString() }))
    await assertFails(updateDoc(period, { [`payments.${OUTSIDER}`]: { status: 'paid' } }))
    await assertFails(updateDoc(period, { memberIds: [MANAGER, MEMBER, OUTSIDER] }))
    await assertSucceeds(updateDoc(period, { memberIds: [MANAGER] }))
  })

  it('renews only with people from the old Kameti that this Manager ran', async () => {
    await seedKameti({ ...started, status: 'completed' })
    const renew = (uid: string, memberIds: string[], overrides: Record<string, unknown> = {}) =>
      setDoc(doc(dbFor(uid), 'kametis', 'k-next'), kametiFixture({ managerId: uid, renewedFrom: 'k1', memberIds, ...overrides }))
    await assertFails(renew(MANAGER, [MANAGER, OUTSIDER]))
    await assertFails(renew(OUTSIDER, [MEMBER]))
    await assertSucceeds(renew(MANAGER, [MANAGER, MEMBER]))
  })
})

describe('kametis/{id}/periods/{id} — denormalized authorization', () => {
  it('refuses a turn that has not started yet, whatever the phone clock says', async () => {
    await seedKameti({ status: 'active', memberIds: [MANAGER, MEMBER], memberOrder: [MANAGER, MEMBER] })
    const period = doc(dbFor(MANAGER), 'kametis', 'k1', 'periods', 'k1-0')
    await assertFails(setDoc(period, periodFixture({ startDate: inDays(2) })))
    await assertSucceeds(setDoc(period, periodFixture()))
  })

  const seedActive = () => seedKameti({ memberIds: [MANAGER, MEMBER], memberOrder: [MANAGER, MEMBER], status: 'active', version: 2 })

  it('allows the manager to create a period with the roster snapshot and rejects others', async () => {
    await seedActive()
    await assertSucceeds(setDoc(doc(dbFor(MANAGER), 'kametis', 'k1', 'periods', 'k1-0'), periodFixture()))
    await assertFails(setDoc(doc(dbFor(MEMBER), 'kametis', 'k1', 'periods', 'k1-bad'), periodFixture({ managerId: MEMBER })))
    await assertFails(setDoc(doc(dbFor(MANAGER), 'kametis', 'k1', 'periods', 'k1-bad'), periodFixture({ turnHolderUid: OUTSIDER })))
  })

  it('permits member reads and denies outsider reads without any cross-document lookup', async () => {
    await seedActive()
    await assertSucceeds(setDoc(doc(dbFor(MANAGER), 'kametis', 'k1', 'periods', 'k1-0'), periodFixture()))
    await assertSucceeds(getDoc(doc(dbFor(MEMBER), 'kametis', 'k1', 'periods', 'k1-0')))
    await assertFails(getDoc(doc(dbFor(OUTSIDER), 'kametis', 'k1', 'periods', 'k1-0')))
    await assertSucceeds(getDoc(doc(dbFor(OUTSIDER), 'kametis', 'k1', 'periods', 'k1-missing'))) // absent doc: existence check for create-only writes
  })

  it('lets only the manager record payments and keeps period identity immutable', async () => {
    await seedActive()
    await assertSucceeds(setDoc(doc(dbFor(MANAGER), 'kametis', 'k1', 'periods', 'k1-0'), periodFixture()))
    await assertSucceeds(
      updateDoc(doc(dbFor(MANAGER), 'kametis', 'k1', 'periods', 'k1-0'), {
        'payments.member-uid': { status: 'paid', updatedAt: serverTimestamp(), updatedBy: MANAGER },
        history: arrayUnion({ uid: MEMBER, status: 'paid', at: new Date().toISOString(), by: MANAGER }),
      }),
    )
    await assertFails(
      updateDoc(doc(dbFor(MEMBER), 'kametis', 'k1', 'periods', 'k1-0'), {
        'payments.member-uid': { status: 'paid', updatedAt: serverTimestamp(), updatedBy: MEMBER },
      }),
    )
    await assertFails(
      updateDoc(doc(dbFor(MANAGER), 'kametis', 'k1', 'periods', 'k1-0'), { turnHolderUid: MEMBER }),
    )
  })
})

describe('field shapes and sizes', () => {
  const profile = (overrides: Record<string, unknown> = {}) => ({
    displayName: 'Member', email: 'm@x.pk', phone: '+923001234567', onboardingComplete: true,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...overrides,
  })
  const user = () => doc(dbFor(MEMBER), 'users', MEMBER)
  const long = (length: number) => 'x'.repeat(length)

  it('accepts only whole-number schedule and cap, and a map of names, on create and Manager update', async () => {
    const bad = [{ frequencyValue: 1.5 }, { frequencyValue: 366 }, { frequencyValue: '1' }, { memberCap: 2.5 }, { memberNames: 'Ali' }, { extra: true }]
    for (const overrides of bad) await assertFails(createKameti(overrides))
    await assertSucceeds(createKameti({ frequencyValue: 365, memberNames: { [MANAGER]: 'M' }, memberIds: [MANAGER] }))
    const edit = (fields: Record<string, unknown>) => updateDoc(doc(dbFor(MANAGER), 'kametis', 'k1'), { ...fields, version: 2, updatedAt: serverTimestamp() })
    for (const fields of [{ frequencyValue: 0 }, { frequencyValue: 1.5 }, { memberCap: 2.5 }, { memberNames: ['Ali'] }]) await assertFails(edit(fields))
    await assertSucceeds(edit({ frequencyValue: 2, memberCap: 4 }))
  })

  it('limits the fields and sizes of a profile', async () => {
    const bad = [{ role: 'admin' }, { displayName: long(81) }, { phone: long(16) }, { phone: 3001234567 }, { email: long(321) }]
    for (const overrides of bad) await assertFails(setDoc(user(), profile(overrides)))
    await assertSucceeds(setDoc(user(), profile({ displayName: long(80), phone: long(15), email: long(320) })))
    for (const fields of [{ displayName: long(81) }, { displayName: '' }, { phone: long(16) }]) await assertFails(updateDoc(user(), { ...fields, updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(user(), { displayName: 'Renamed', phone: '+923001234567', onboardingComplete: true, updatedAt: serverTimestamp() }))
  })

  it('still updates an old profile that has no phone or email', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => void (await setDoc(doc(ctx.firestore(), 'users', MEMBER), { displayName: 'Member' })))
    await assertSucceeds(updateDoc(user(), { displayName: 'Renamed', updatedAt: serverTimestamp() }))
  })

  it('refuses an oversized invite token in a join record', async () => {
    await seedKameti()
    const token = long(129)
    await testEnv.withSecurityRulesDisabled(async (ctx) => void (await setDoc(doc(ctx.firestore(), 'invites', token), inviteFixture())))
    await assertFails(setDoc(doc(dbFor(MEMBER), 'kametis', 'k1', 'joins', MEMBER), { token, createdAt: serverTimestamp() }))
  })
})

describe('period records', () => {
  const uids = (count: number) => [MANAGER, ...Array.from({ length: count - 1 }, (_, index) => `member-${index}`)]
  const pending = (members: string[]) => Object.fromEntries(members.map((uid) => [uid, { status: 'pending' }]))
  const period = () => doc(dbFor(MANAGER), 'kametis', 'k1', 'periods', 'k1-0')
  const entry = (status: string) => ({ uid: MEMBER, status, at: new Date().toISOString(), by: MANAGER })
  const pay = (status: string) => ({ [`payments.${MEMBER}`]: { status, updatedAt: serverTimestamp(), updatedBy: MANAGER } })
  const started = (members: string[] = [MANAGER, MEMBER]) => seedKameti({ memberIds: members, memberOrder: members, memberCap: 100, status: 'active', version: 2 })

  it('starts every payment as plain pending, for members only, with no history', async () => {
    await started()
    const bad = [
      { payments: { [MEMBER]: { status: 'paid' } } },
      { payments: { [MEMBER]: { status: 'pending', updatedBy: MANAGER } } },
      { payments: { [MEMBER]: 'pending' } },
      { payments: pending([OUTSIDER]) },
      { history: [] },
    ]
    for (const overrides of bad) await assertFails(setDoc(period(), periodFixture(overrides)))
    await assertSucceeds(setDoc(period(), periodFixture({ payments: pending([MANAGER, MEMBER]) })))
  })

  it('takes a payment with or without history, so older builds keep working, and never loses entries', async () => {
    await started()
    await assertSucceeds(setDoc(period(), periodFixture({ payments: pending([MANAGER, MEMBER]) })))
    await assertSucceeds(updateDoc(period(), pay('paid'))) // what builds before 33a4869 send
    const first = entry('paid')
    await assertSucceeds(updateDoc(period(), { ...pay('paid'), history: arrayUnion(first) }))
    await assertFails(updateDoc(period(), { ...pay('pending'), history: [entry('pending'), entry('paid')] }))
    await assertSucceeds(updateDoc(period(), { memberIds: [MANAGER] })) // removing access touches no payments
  })

  it('stays within the Rules limits for 100 members', async () => {
    const members = uids(100)
    members[1] = MEMBER
    await started(members)
    await assertSucceeds(setDoc(period(), periodFixture({ memberIds: members, payments: pending(members), amount: 10000 })))
    await assertSucceeds(updateDoc(period(), { ...pay('paid'), history: arrayUnion(entry('paid')) }))
  })
})

describe('crash reports', () => {
  const report = (overrides: Record<string, unknown> = {}) => ({ message: 'TypeError: x', stack: 'at f (index.js:1:2)', path: '/dashboard', version: 'abc', createdAt: serverTimestamp(), ...overrides })
  const create = (uid: string, data: Record<string, unknown>) => setDoc(doc(dbFor(uid), 'errors', 'e1'), data)

  it('can be created by a signed-in user, and by nobody else', async () => {
    await assertFails(setDoc(doc(testEnv.unauthenticatedContext().firestore(), 'errors', 'e0'), report()))
    await assertSucceeds(create(MEMBER, report()))
  })

  it('cannot be read, listed, changed or deleted', async () => {
    await assertSucceeds(create(MEMBER, report()))
    const db = dbFor(MEMBER)
    await assertFails(getDoc(doc(db, 'errors', 'e1')))
    await assertFails(getDocs(collection(db, 'errors')))
    await assertFails(updateDoc(doc(db, 'errors', 'e1'), { message: 'y' }))
    await assertFails(deleteDoc(doc(db, 'errors', 'e1')))
    await assertFails(create(OUTSIDER, report()))
  })

  it.each([
    ['an extra field', { uid: MEMBER }],
    ['a long message', { message: 'x'.repeat(501) }],
    ['a long stack', { stack: 'x'.repeat(2001) }],
    ['a long path', { path: 'x'.repeat(101) }],
    ['a long version', { version: 'x'.repeat(41) }],
    ['a message that is not text', { message: 1 }],
    ['a phone-chosen time', { createdAt: new Date(0) }],
  ])('is refused with %s', async (_name, change) => {
    await assertFails(create(MEMBER, report(change)))
  })

  it('is refused with a field missing', async () => {
    const { stack: _stack, ...partial } = report()
    await assertFails(create(MEMBER, partial))
  })
})

describe('member pictures', () => {
  const kameti = (uid: string) => doc(dbFor(uid), 'kametis', 'k1')
  const seeded = { memberIds: [MEMBER, MEMBER_2], memberNames: { [MEMBER]: 'Member', [MEMBER_2]: 'Two' }, memberPictures: { [MEMBER_2]: 'sara' } }
  const own = (uid: string, value: unknown) => updateDoc(kameti(uid), { [`memberPictures.${uid}`]: value, updatedAt: serverTimestamp() })
  const byManager = (fields: Record<string, unknown>) => updateDoc(kameti(MANAGER), { ...fields, version: 2, updatedAt: serverTimestamp() })

  it('lets a member set their own picture, and only a real one', async () => {
    await seedKameti(seeded)
    await assertSucceeds(own(MEMBER, 'ali'))
    await assertFails(own(MEMBER, 'someone'))
    await assertFails(own(MEMBER, 7))
    await assertFails(updateDoc(kameti(MEMBER), { [`memberPictures.${MEMBER_2}`]: 'ali', updatedAt: serverTimestamp() }))
  })

  it('lets the Manager set their own and take others away, never set another', async () => {
    await seedKameti(seeded)
    await assertFails(byManager({ [`memberPictures.${MEMBER_2}`]: 'ali' }))
    await assertSucceeds(byManager({ [`memberPictures.${MANAGER}`]: 'ali', [`memberPictures.${MEMBER_2}`]: deleteField() }))
  })

  it('takes a picture with a join, and still lets an older version join without one', async () => {
    const join = async (uid: string, fields: Record<string, unknown>) => {
      await holdInvite(uid)
      return updateDoc(kameti(uid), { memberIds: arrayUnion(uid), [`memberNames.${uid}`]: 'New', ...fields, updatedAt: serverTimestamp() })
    }
    await seedKameti()
    await assertSucceeds(join(MEMBER, {}))
    await assertFails(join(MEMBER_2, { [`memberPictures.${MEMBER_2}`]: 'someone' }))
    await assertSucceeds(join(MEMBER_2, { [`memberPictures.${MEMBER_2}`]: 'sara' }))
  })
})

describe('kametis/{id}/contacts/{uid}', () => {
  const contact = (reader: string, owner = reader) => doc(dbFor(reader), 'kametis', 'k1', 'contacts', owner)
  const number = (overrides: Record<string, unknown> = {}) => ({ phone: '+923001234567', updatedAt: serverTimestamp(), ...overrides })
  const list = (uid: string) => getDocs(collection(dbFor(uid), 'kametis', 'k1', 'contacts'))
  beforeEach(() => seedKameti({ memberIds: [MEMBER, MEMBER_2] }))

  it('is written by its owner and read by the Manager and members', async () => {
    await assertSucceeds(setDoc(contact(MEMBER), number()))
    await assertSucceeds(setDoc(contact(MANAGER), number()))
    for (const uid of [MANAGER, MEMBER, MEMBER_2]) await assertSucceeds(list(uid))
  })

  it('is closed to an invite holder, a removed member and a stranger', async () => {
    await assertSucceeds(setDoc(contact(MEMBER), number()))
    await holdInvite(MEMBER_3)
    await assertFails(list(MEMBER_3))
    await assertFails(list(OUTSIDER))
    await assertFails(setDoc(contact(OUTSIDER), number()))
    await seedKameti({ memberIds: [MEMBER_2] })
    await assertFails(list(MEMBER))
    await assertFails(getDoc(contact(MEMBER, MEMBER)))
    await assertFails(setDoc(contact(MEMBER), number()))
  })

  it('cannot be written for another person, or with anything but a number', async () => {
    await assertFails(setDoc(contact(MANAGER, MEMBER), number()))
    await assertFails(setDoc(contact(MEMBER_2, MEMBER), number()))
    for (const bad of [{ phone: 1 }, { phone: '123' }, { phone: '1'.repeat(16) }, { name: 'x' }, { updatedAt: new Date(0) }]) await assertFails(setDoc(contact(MEMBER), number(bad)))
  })

  it('is removed by its owner or the Manager only', async () => {
    await assertSucceeds(setDoc(contact(MEMBER), number()))
    await assertFails(deleteDoc(contact(MEMBER_2, MEMBER)))
    await assertSucceeds(deleteDoc(contact(MANAGER, MEMBER)))
    await assertSucceeds(deleteDoc(contact(MEMBER)))
  })

  it('is hidden once the Kameti is deleted', async () => {
    await assertSucceeds(setDoc(contact(MEMBER), number()))
    await seedKameti({ memberIds: [MEMBER], deleted: true })
    await assertFails(list(MANAGER))
  })
})
