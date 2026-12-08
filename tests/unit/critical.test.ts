// Critical-path tests for money, dates and the offline queue. IDs match docs/TEST-REPORT.md.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { database } from '../../src/core/db/database'
import { calculatePeriods, getTurnTimeline, periodRoster } from '../../src/core/engine/kametiEngine'
import { formatCurrency } from '../../src/core/currency/formatCurrency'
import { kametiInputSchema } from '../../src/core/validation/domainSchemas'
import { toAppError, isRetryableAppError } from '../../src/core/errors/errorMapping'
import { claimDevice, unsentCount } from '../../src/core/repository/authService'
import { kametiRepository } from '../../src/core/repository/kametiRepository'
import { periodRepository } from '../../src/core/repository/periodRepository'
import { userRepository } from '../../src/core/repository/userRepository'
import { discardFailed, processQueue } from '../../src/core/sync/syncEngine'
import { queueOperation } from '../../src/core/sync/intents'
import { parseInviteCode } from '../../src/features/kameti-join/inviteCode'
import type { Kameti } from '../../src/types/kameti'
import type { UserId } from '../../src/types/common'

const MANAGER = 'manager-uid' as UserId
const ALI = 'ali-uid' as UserId

const kameti = (overrides: Partial<Kameti> = {}): Kameti => ({
  id: 'k1' as Kameti['id'],
  name: 'Family Committee',
  managerId: MANAGER,
  amount: 10000,
  frequencyValue: 1,
  frequencyUnit: 'months',
  memberCap: 2,
  memberIds: [MANAGER, ALI],
  memberOrder: [MANAGER, ALI],
  memberNames: { [MANAGER]: 'Manager', [ALI]: 'Ali' },
  status: 'processing',
  updatedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  schemaVersion: 1,
  ...overrides,
})

/** Karachi calendar day of an instant, so assertions read the same on any machine. */
const day = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date(iso))
const starts = (firstDay: string, count: number, unit: Kameti['frequencyUnit'] = 'months') =>
  calculatePeriods({
    memberOrder: Array.from({ length: count }, (_, index) => `m${index}` as UserId),
    firstTurnDate: new Date(`${firstDay}T00:00:00+05:00`).toISOString(),
    frequencyValue: 1,
    frequencyUnit: unit,
  })

beforeEach(async () => {
  await database.delete()
  await database.open()
})

describe('ENG — turn schedule', () => {
  it.each(['months', 'weeks'] as const)('ENG-01 %s: 100 members get one turn each with no gap or overlap', (unit) => {
    const turns = starts('2026-01-15', 100, unit)
    expect(turns).toHaveLength(100)
    expect(new Set(turns.map((turn) => turn.userId)).size).toBe(100)
    for (let index = 1; index < turns.length; index += 1) expect(turns[index]!.startDate).toBe(turns[index - 1]!.endDate)
  })

  it('ENG-02 a 30th start survives February and returns to the 30th', () => {
    expect(starts('2027-01-30', 4).map((turn) => day(turn.startDate))).toEqual(['2027-01-30', '2027-02-28', '2027-03-30', '2027-04-30'])
  })

  it('ENG-03 a month-end start lands on 29 February in a leap year', () => {
    expect(day(starts('2028-01-31', 2)[1]!.startDate)).toBe('2028-02-29')
  })

  it('ENG-04 exactly one turn is current at every boundary instant', () => {
    const turns = starts('2026-01-31', 12)
    for (const turn of turns) {
      const live = getTurnTimeline(
        { memberOrder: turns.map((entry) => entry.userId), firstTurnDate: turns[0]!.startDate, frequencyValue: 1, frequencyUnit: 'months' },
        new Date(turn.startDate),
      ).filter((entry) => entry.state === 'current')
      expect(live.map((entry) => entry.periodIndex)).toEqual([turn.periodIndex])
    }
  })

  it('ENG-05 an ended turn still counts a member who was removed afterwards', () => {
    const period = { endDate: '2026-02-01T00:00:00.000Z', payments: { [MANAGER]: { status: 'paid' as const }, [ALI]: { status: 'pending' as const } } }
    expect(periodRoster([MANAGER], period, new Date('2026-03-01T00:00:00Z'))).toEqual([MANAGER, ALI])
  })
})

describe('VAL — input limits and money display', () => {
  const valid = { name: 'Kameti', amount: 10000, frequencyValue: 1, frequencyUnit: 'months', memberCap: 10 }

  it.each([
    ['blank name', { name: '   ' }],
    ['81-letter name', { name: 'a'.repeat(81) }],
    ['zero amount', { amount: 0 }],
    ['negative amount', { amount: -5 }],
    ['NaN amount', { amount: Number.NaN }],
    ['1 member', { memberCap: 1 }],
    ['101 members', { memberCap: 101 }],
    ['fractional members', { memberCap: 2.5 }],
    ['unknown frequency', { frequencyUnit: 'years' }],
  ])('VAL-01 rejects %s', (_, change) => {
    expect(kametiInputSchema.safeParse({ ...valid, ...change }).success).toBe(false)
  })

  it('VAL-02 formats rupees with lakh grouping and no paisa', () => {
    expect(formatCurrency(100000)).toBe('Rs 1,00,000')
    expect(formatCurrency(10_000_000 * 100)).toBe('Rs 1,00,00,00,000')
    expect(formatCurrency(999.6)).toBe('Rs 1,000')
  })

  it.each(['<script>alert(1)</script>', 'javascript:alert(1)', '../../dashboard', 'abc', 'a'.repeat(65), 'https://evil.example/join/'])(
    'VAL-03 invite code input %s is refused',
    (input) => expect(parseInviteCode(input)).toBeNull(),
  )

  it('VAL-04 only connection errors are retried', () => {
    const firebaseError = (code: string) => Object.assign(new Error(code), { code })
    for (const code of ['unavailable', 'deadline-exceeded']) expect(isRetryableAppError(toAppError(firebaseError(code)))).toBe(true)
    for (const code of ['permission-denied', 'not-found', 'invalid-argument']) expect(isRetryableAppError(toAppError(firebaseError(code)))).toBe(false)
  })
})

describe('CFG — build safety', () => {
  it.each(['VITE_MOCK_MODE', 'VITE_USE_EMULATOR'])('CFG-01 a production build refuses %s=true', async (flag) => {
    vi.stubEnv('VITE_ENV', 'production')
    vi.stubEnv('VITE_MOCK_MODE', 'false')
    vi.stubEnv('VITE_USE_EMULATOR', 'false')
    for (const key of ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID']) vi.stubEnv(`VITE_FIREBASE_${key}`, 'x')
    vi.stubEnv(flag, 'true')
    vi.resetModules()
    await expect(import('../../src/core/config/env')).rejects.toThrow(/not allowed/)
    vi.unstubAllEnvs()
  })
})

describe('ERR — sign-in messages', () => {
  const failure = (code: string) => toAppError(Object.assign(new Error(`Firebase: Error (${code}).`), { code })).message

  it('ERR-01 never shows Firebase wording', () => {
    expect(failure('auth/internal-error')).toBe('Could not sign in. Check your connection and try again.')
    expect(failure('auth/popup-blocked')).toMatch(/Allow pop-ups/)
  })

  it('ERR-02 says nothing when the user closes the Google window', () => {
    expect(failure('auth/popup-closed-by-user')).toBe('')
  })
})

describe('SYN — offline queue', () => {
  const sent = async () => {
    const types: string[] = []
    await processQueue(async (operation) => void types.push(operation.type), new Date(Date.now() + 60_000))
    return types
  }

  it('SYN-01 offline create → edit → start is replayed in that order', async () => {
    await kametiRepository.saveWithSync(kameti(), 'createKameti')
    await kametiRepository.saveWithSync(kameti({ name: 'Renamed', version: 2 }), 'updateKameti')
    await kametiRepository.saveWithSync(kameti({ status: 'active', version: 3, firstTurnDate: '2026-02-01T00:00:00.000Z' }), 'startKameti')
    expect(await sent()).toEqual(['createKameti', 'updateKameti', 'startKameti'])
  })

  const failFirst = () =>
    processQueue(async () => {
      throw Object.assign(new Error('refused'), { code: 'permission-denied' })
    })

  it('SYN-02 discarding a refused Create also drops the changes that depend on it', async () => {
    await kametiRepository.saveWithSync(kameti(), 'createKameti')
    await kametiRepository.saveWithSync(kameti({ name: 'Renamed', version: 2 }), 'updateKameti')
    await failFirst()
    await discardFailed()
    expect(await database.syncOperations.where('aggregateId').equals('k1').count()).toBe(0)
  })

  it('SYN-03 discarding a refused Start also drops the turns and payments recorded after it', async () => {
    const active = kameti({ status: 'active', version: 2, firstTurnDate: new Date(Date.now() - 86_400_000).toISOString() })
    await kametiRepository.saveWithSync(active, 'startKameti')
    await periodRepository.ensurePeriods(active, new Date())
    await periodRepository.setPayment(active.id, 'k1-0' as never, ALI, 'paid', active.version)
    await failFirst()
    await discardFailed()
    expect(await database.syncOperations.where('aggregateId').equals('k1').count()).toBe(0)
  })

  it('SYN-07 discarding a refused turn record also drops the payments marked on it', async () => {
    const active = kameti({ status: 'active', firstTurnDate: new Date(Date.now() - 86_400_000).toISOString() })
    await database.kametis.put(active)
    await periodRepository.ensurePeriods(active, new Date())
    await periodRepository.setPayment(active.id, 'k1-0' as never, ALI, 'paid', active.version)
    await failFirst()
    await discardFailed()
    expect(await database.syncOperations.count()).toBe(0)
  })

  it('SYN-04 two screens recording turns at once create each turn once', async () => {
    const active = kameti({ status: 'active', firstTurnDate: new Date(Date.now() - 86_400_000).toISOString() })
    await database.kametis.put(active)
    await Promise.all([periodRepository.ensurePeriods(active, new Date()), periodRepository.ensurePeriods(active, new Date())])
    expect(await database.periods.count()).toBe(1)
    expect(await database.syncOperations.where('status').equals('queued').count()).toBe(1)
  })

  it('SYN-05 another account on the same phone starts with nothing of the last one', async () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) })
    await claimDevice(MANAGER)
    await kametiRepository.saveWithSync(kameti(), 'createKameti')
    await claimDevice(MANAGER)
    expect(await unsentCount()).toBe(1)
    await claimDevice(ALI)
    expect([await database.kametis.count(), await unsentCount()]).toEqual([0, 0])
    vi.unstubAllGlobals()
  })

  it('SYN-06 failed changes still count as unsent before sign-out', async () => {
    await queueOperation('markPayment', 'k1', 'x', {})
    await failFirst()
    expect(await unsentCount()).toBe(1)
  })

  /** A change as it was saved while the phone clock was `ahead` milliseconds out. */
  const stamped = async (ahead: number, retryCount = 0) => {
    const at = new Date(Date.now() + ahead).toISOString()
    await database.syncOperations.put({ id: 'old' as never, type: 'createKameti', aggregateId: 'k1' as never, dedupeKey: 'old', payload: {}, localVersion: 1, retryCount, status: 'queued', createdAt: at, nextRetryAt: at })
  }
  const sentNow = async () => {
    const types: string[] = []
    await processQueue(async (operation) => void types.push(operation.type))
    return types
  }
  const TWO_DAYS = 2 * 86_400_000

  it('SYN-08 a change made while the clock was ahead is sent once the clock is corrected', async () => {
    await stamped(TWO_DAYS)
    expect(await sentNow()).toEqual(['createKameti'])
  })

  it('SYN-09 so is one that had already failed once under the wrong clock', async () => {
    await stamped(TWO_DAYS, 1)
    expect(await sentNow()).toEqual(['createKameti'])
  })

  it('SYN-10 an ordinary retry still waits its turn', async () => {
    await stamped(30_000, 1)
    expect(await sentNow()).toEqual([])
  })

  it('SYN-11 a later change stays behind it, even after the clock is corrected and the app reopened', async () => {
    await stamped(TWO_DAYS)
    await queueOperation('updateKameti', 'k1', 'new', {})
    expect(await sentNow()).toEqual(['createKameti', 'updateKameti'])
  })
})

describe('PRO — profile', () => {
  it('PRO-01 renaming myself updates the name members see in Kametis I run', async () => {
    await database.kametis.put(kameti())
    await userRepository.save({ id: MANAGER, displayName: 'New Name', email: 'm@example.com', phone: '+923001234567', onboardingComplete: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' })
    expect((await database.kametis.get('k1'))?.memberNames?.[MANAGER]).toBe('New Name')
  })
})
