import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'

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
  startDate: new Date().toISOString(),
  endDate: new Date().toISOString(),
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

  it('lets any signed-in user fetch a Kameti that is still collecting members (invite link), but never list', async () => {
    await seedKameti()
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
    const join = (uid: string, memberIds: string[]) =>
      updateDoc(doc(dbFor(uid), 'kametis', 'k1'), { memberIds, updatedAt: serverTimestamp() })
    await assertSucceeds(join(MEMBER, [MEMBER]))
    await assertFails(join(MEMBER, [MEMBER, MEMBER])) // duplicate append
    await assertSucceeds(join(MEMBER_2, [MEMBER, MEMBER_2]))
    await assertFails(join(MEMBER_3, [MEMBER, MEMBER_2, MEMBER_3])) // cap reached
  })

  it('lets a joiner add only their own display name', async () => {
    await seedKameti({ memberIds: [MEMBER], memberNames: { [MEMBER]: 'Member' } })
    const join = (names: Record<string, string>) =>
      updateDoc(doc(dbFor(MEMBER_2), 'kametis', 'k1'), { memberIds: [MEMBER, MEMBER_2], memberNames: names, updatedAt: serverTimestamp() })
    await assertFails(join({ [MEMBER]: 'Renamed by someone else', [MEMBER_2]: 'Two' }))
    await assertSucceeds(join({ [MEMBER]: 'Member', [MEMBER_2]: 'Two' }))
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

describe('kametis/{id}/periods/{id} — denormalized authorization', () => {
  const seedActive = () => seedKameti({ memberIds: [MEMBER], memberOrder: [MEMBER], status: 'active', version: 2 })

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
