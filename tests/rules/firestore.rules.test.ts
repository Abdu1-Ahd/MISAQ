import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { arrayUnion, collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'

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
