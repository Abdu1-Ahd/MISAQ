import { addMonths } from 'date-fns'
import { database } from '../db/database'
import { calculatePeriods, getTurnTimeline, periodFromTurn } from '../engine/kametiEngine'
import { MOCK_USER_ID } from '../../features/auth/authStore'
import type { Kameti, Period } from '../../types/kameti'
import type { PaymentMap } from '../../types/payment'
import type { UserProfile } from '../../types/user'
import type { UserId } from '../../types/common'

const uid = (value: string) => value as UserId
const me = uid(MOCK_USER_ID)
/** Bump when the fixture shape changes so existing mock databases reseed. */
const SEED_MARKER = 'mock-gulshan-family'

const NAMES = ['Ali', 'Sara', 'Bilal', 'Hina', 'Omar', 'Zain', 'Noor', 'Hamza', 'Iqra', 'Tariq', 'Usman', 'Salman', 'Zubair', 'Faisal', 'Nadia', 'Ayesha', 'Kamran']
const person = (name: string) => uid(`member-${name.toLowerCase()}`)
const nameOf = (member: UserId) => (member === me ? 'Hamza Sheikh' : NAMES.find((name) => person(name) === member)!)

/** The 15th of the next month (or this month, if still ahead) — matches the "15 Nov" tiles in Figma. */
function nextFifteenth(now: Date): Date {
  const candidate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 15))
  return candidate.getTime() > now.getTime() ? candidate : addMonths(candidate, 1)
}

// The Figma people's pictures.
const PICTURES: Record<string, string> = { Ali: 'ali', Sara: 'sara', Bilal: 'bilal', Hina: 'hina', Omar: 'omar', Zain: 'usman', Noor: 'noor', Hamza: 'hamza', Iqra: 'saima', Tariq: 'tariq', Usman: 'usman', Salman: 'omar', Zubair: 'ali', Faisal: 'bilal', Nadia: 'rabia', Ayesha: 'ayesha', Kamran: 'tariq' }

function kameti(id: string, fields: Partial<Kameti> & Pick<Kameti, 'name' | 'managerId' | 'memberOrder'>, nowIso: string): Kameti {
  return {
    id: id as Kameti['id'],
    amount: 10000,
    frequencyValue: 1,
    frequencyUnit: 'months',
    memberCap: fields.memberOrder.length,
    memberNames: Object.fromEntries([fields.managerId, ...fields.memberOrder].map((member) => [member, nameOf(member)])),
    memberPictures: Object.fromEntries([fields.managerId, ...fields.memberOrder].map((member) => [member, PICTURES[nameOf(member)] ?? 'omar'])),
    memberIds: fields.memberOrder,
    status: 'active',
    startedAt: fields.firstTurnDate,
    updatedAt: nowIso,
    version: 1,
    schemaVersion: 1,
    createdAt: nowIso,
    ...fields,
  }
}

/** Periods up to now: past ones fully paid, the current one paid except `pendingIds`. */
function periodsFor(k: Kameti, now: Date, pendingIds: UserId[], recordedBy: UserId): Period[] {
  const nowIso = now.toISOString()
  return getTurnTimeline(k, now)
    .filter((turn) => turn.state !== 'upcoming')
    .map((turn) => {
      const isCurrent = turn.state === 'current'
      const payments: PaymentMap = Object.fromEntries(
        k.memberOrder.map((member) =>
          isCurrent && pendingIds.includes(member)
            ? [member, { status: 'pending' as const }]
            : [member, { status: 'paid' as const, updatedAt: turn.startDate, updatedBy: recordedBy }],
        ),
      )
      return { ...periodFromTurn(k, turn, nowIso), payments }
    })
}

/**
 * Mock-mode fixtures (plan D4): the Figma screens' data, seeded into Dexie so every
 * screen runs through the real repository path with no network or Firebase project.
 */
export async function seedMockData(): Promise<void> {
  if (await database.kametis.get(SEED_MARKER)) return

  const now = new Date()
  const nowIso = now.toISOString()
  const fifteenth = nextFifteenth(now)
  const monthsBefore = (months: number) => addMonths(fifteenth, -months).toISOString()

  const profiles: UserProfile[] = [
    { id: me, displayName: 'Hamza Sheikh', email: 'hamza@example.com', phone: '+923001234567', onboardingComplete: true, createdAt: nowIso, updatedAt: nowIso },
    ...NAMES.map((name) => ({ id: person(name), displayName: name, email: `${name.toLowerCase()}@example.com`, phone: '+923000000000', onboardingComplete: true, createdAt: nowIso, updatedAt: nowIso })),
  ]

  // S-09 / S-10: I manage it; 10 members, 4th turn in progress, 8 of 10 paid.
  const gulshan = kameti(SEED_MARKER, {
    name: 'Gulshan Family',
    managerId: me,
    memberOrder: [me, ...['Ali', 'Sara', 'Bilal', 'Hina', 'Omar', 'Zain', 'Noor', 'Hamza', 'Iqra'].map(person)],
    firstTurnDate: monthsBefore(4),
  }, nowIso)
  // S-05 / S-06: I manage it; still collecting members (7 of 10).
  const bahria = kameti('mock-bahria-savings', {
    name: 'Bahria Savings',
    managerId: me,
    amount: 20000,
    memberCap: 10,
    memberOrder: [me, ...['Ali', 'Sara', 'Bilal', 'Hina', 'Omar', 'Zain'].map(person)],
    status: 'processing',
    firstTurnDate: undefined,
  }, nowIso)
  // S-11 / S-12: Tariq manages; my turn (3 of 10) is next, I've paid this month.
  const office = kameti('mock-office-kameti', {
    name: 'Office Kameti',
    managerId: person('Tariq'),
    memberOrder: [person('Tariq'), person('Bilal'), me, ...['Ali', 'Usman', 'Hamza', 'Salman', 'Zubair', 'Noor', 'Iqra'].map(person)],
    firstTurnDate: monthsBefore(2),
  }, nowIso)
  // Home: I contribute, my turn is ~3 months away and I'm pending this month.
  const family = kameti('mock-family-kameti', {
    name: 'Family Kameti',
    managerId: person('Faisal'),
    memberOrder: [person('Faisal'), person('Nadia'), person('Ayesha'), person('Kamran'), me, ...['Ali', 'Sara', 'Omar', 'Noor', 'Iqra'].map(person)],
    firstTurnDate: monthsBefore(1),
  }, nowIso)
  // S-08: an open invite I'm not in yet — /join/mock-clifton-committee
  const clifton = kameti('mock-clifton-committee', {
    name: 'Clifton Committee',
    managerId: person('Nadia'),
    memberCap: 10,
    memberOrder: ['Nadia', 'Ali', 'Sara', 'Bilal', 'Hina', 'Omar', 'Zain'].map(person),
    status: 'processing',
    firstTurnDate: undefined,
  }, nowIso)
  // S-14: finished cycles.
  const finished = (id: string, name: string, manager: UserId): Kameti => {
    const order = [manager, me, ...['Ali', 'Sara', 'Bilal', 'Hina', 'Omar', 'Zain', 'Noor', 'Iqra'].map(person)].slice(0, 10)
    return kameti(id, { name, managerId: manager, memberOrder: order, status: 'completed', firstTurnDate: monthsBefore(24) }, nowIso)
  }
  const archived = [finished('mock-old-office', 'Eid Kameti', person('Tariq')), finished('mock-old-family', 'School Kameti', me)]

  const periods = [
    ...periodsFor(gulshan, now, [person('Hamza'), person('Iqra')], me),
    ...periodsFor(office, now, [], person('Tariq')),
    ...periodsFor(family, now, [me], person('Faisal')),
    ...archived.flatMap((k) => calculatePeriods(k).map((turn) => ({ ...periodFromTurn(k, turn, nowIso), payments: Object.fromEntries(k.memberOrder.map((m) => [m, { status: 'paid' as const }])) }))),
  ]

  const contacts = [gulshan, office, family].flatMap((k) => [...new Set([k.managerId, ...k.memberOrder])].map((member) => ({ kametiId: k.id, uid: member, phone: member === me ? '+923001234567' : '+923000000000' })))

  await database.transaction('rw', database.users, database.kametis, database.periods, database.contacts, async () => {
    await Promise.all([database.kametis.clear(), database.periods.clear()])
    await database.users.bulkPut(profiles)
    await database.kametis.bulkPut([gulshan, bahria, office, family, clifton, ...archived])
    await database.periods.bulkPut(periods)
    await database.contacts.bulkPut(contacts)
  })
}
