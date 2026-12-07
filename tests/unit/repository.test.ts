import { beforeEach, describe, expect, it, vi } from 'vitest'
import { database } from '../../src/core/db/database'
import { kametiRepository } from '../../src/core/repository/kametiRepository'
import { periodRepository } from '../../src/core/repository/periodRepository'
import type { Kameti, Period } from '../../src/types/kameti'
import type { UserId } from '../../src/types/common'

const uid = (value: string) => value as UserId

const kametiFixture = (overrides: Partial<Kameti> = {}): Kameti => ({
  id: 'kameti-1' as Kameti['id'],
  name: 'Family Committee',
  managerId: uid('manager-1'),
  amount: 10000,
  frequencyValue: 1,
  frequencyUnit: 'months',
  memberCap: 5,
  memberIds: [uid('manager-1'), uid('user-1')],
  memberOrder: [uid('manager-1'), uid('user-1')],
  status: 'active',
  startedAt: '2026-01-01T00:00:00.000Z',
  firstTurnDate: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  version: 2,
  schemaVersion: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
})

const periodFixture = (overrides: Partial<Period> = {}): Period => ({
  id: 'kameti-1-0' as Period['id'],
  kametiId: 'kameti-1' as Period['kametiId'],
  periodIndex: 0,
  turnHolderUid: uid('manager-1'),
  managerId: uid('manager-1'),
  memberIds: [uid('manager-1'), uid('user-1')],
  startDate: '2026-01-01T00:00:00.000Z',
  endDate: '2026-02-01T00:00:00.000Z',
  payments: {},
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
})

beforeEach(async () => {
  await database.delete()
  await database.open()
})

describe('kametiRepository', () => {
  it('round-trips a fixture through the repository boundary without a network', async () => {
    const kameti = kametiFixture()
    await kametiRepository.save(kameti)
    const loaded = await kametiRepository.getById(kameti.id)
    expect(loaded?.name).toBe('Family Committee')
    expect(loaded?.memberIds).toHaveLength(2)
  })

  it('listForUser returns each Kameti once for members who are also managers', async () => {
    await kametiRepository.save(kametiFixture())
    await kametiRepository.save(kametiFixture({ id: 'kameti-2' as Kameti['id'], managerId: uid('user-1') }))
    const list = await kametiRepository.listForUser(uid('user-1'))
    expect(list.map((k) => k.id).sort()).toEqual(['kameti-1', 'kameti-2'])
  })

  it('saveWithSync writes locally and enqueues exactly one durable operation', async () => {
    await kametiRepository.saveWithSync(kametiFixture(), 'createKameti')
    expect(await database.kametis.count()).toBe(1)
    const queued = await database.syncOperations.where('status').equals('queued').toArray()
    expect(queued).toHaveLength(1)
    expect(queued[0]?.type).toBe('createKameti')
    expect(queued[0]?.localVersion).toBe(2)
  })

  it('observes dashboard changes through liveQuery', async () => {
    const updates: number[] = []
    const subscription = kametiRepository.observeDashboard(uid('user-1')).subscribe((kametis) => updates.push(kametis.length))
    // Wait for the initial emission before mutating, then for the change notification.
    await vi.waitFor(() => expect(updates.length).toBeGreaterThanOrEqual(1))
    await kametiRepository.save(kametiFixture())
    await vi.waitFor(() => expect(updates.length).toBeGreaterThanOrEqual(2))
    subscription.unsubscribe()
    expect(updates.at(-1)).toBe(1)
  })
})

describe('periodRepository', () => {
  it('returns the current period as the highest period index', async () => {
    await database.periods.bulkPut([
      periodFixture(),
      periodFixture({ id: 'kameti-1-1' as Period['id'], periodIndex: 1, turnHolderUid: uid('user-1') }),
    ])
    const current = await periodRepository.getCurrentPeriod('kameti-1' as Period['kametiId'])
    expect(current?.periodIndex).toBe(1)
  })

  it('setPayment writes through locally and coalesces rapid toggles to one queued operation', async () => {
    await database.periods.put(periodFixture())
    await periodRepository.setPayment('kameti-1' as Period['kametiId'], 'kameti-1-0' as Period['id'], uid('user-1'), 'paid', 2)
    await periodRepository.setPayment('kameti-1' as Period['kametiId'], 'kameti-1-0' as Period['id'], uid('user-1'), 'pending', 2)
    await periodRepository.setPayment('kameti-1' as Period['kametiId'], 'kameti-1-0' as Period['id'], uid('user-1'), 'paid', 2)

    const period = await database.periods.get('kameti-1-0')
    expect(period?.payments['user-1']?.status).toBe('paid')
    const queued = await database.syncOperations.where('status').equals('queued').toArray()
    expect(queued).toHaveLength(1)
    expect(queued[0]?.payload).toMatchObject({ status: 'paid' })
  })

  it('rejects payments for a period that does not exist locally', async () => {
    await expect(
      periodRepository.setPayment('kameti-x' as Period['kametiId'], 'kameti-x-0' as Period['id'], uid('user-1'), 'paid', 1),
    ).rejects.toMatchObject({ code: 'validation' })
  })

  it('ensurePeriods backfills started turns as Pending, keeps existing ones, and completes a finished Kameti', async () => {
    const kameti = kametiFixture()
    await database.kametis.put(kameti)
    await database.periods.put(periodFixture({ payments: { 'manager-1': { status: 'paid' } } }))

    // Mid second turn: period 0 exists, period 1 must be created.
    await periodRepository.ensurePeriods(kameti, new Date('2026-02-10T00:00:00Z'))
    const periods = await periodRepository.getPeriods(kameti.id)
    expect(periods.map((period) => period.periodIndex)).toEqual([0, 1])
    expect(periods[0]?.payments['manager-1']?.status).toBe('paid')
    expect(periods[1]?.payments).toEqual({ 'manager-1': { status: 'pending' }, 'user-1': { status: 'pending' } })
    expect((await database.kametis.get(kameti.id))?.status).toBe('active')

    // After the last turn ends the Kameti moves to the Archive.
    await periodRepository.ensurePeriods(kameti, new Date('2026-04-01T00:00:00Z'))
    expect((await database.kametis.get(kameti.id))?.status).toBe('completed')
  })
})
