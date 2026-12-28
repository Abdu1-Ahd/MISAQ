import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { database } from '../../src/core/db/database'
import { isComplete } from '../../src/core/engine/kametiEngine'
import { periodRepository } from '../../src/core/repository/periodRepository'
import { karachiMidnight, runningDates, shareOf } from '../../src/features/kameti-create/runningModel'
import type { Kameti } from '../../src/types/kameti'
import type { UserId } from '../../src/types/common'

describe('a running Kameti’s dates', () => {
  it('counts the turns already over', () => {
    expect(runningDates('2026-07-15', 10, 'months', '2026-10-20')).toEqual({ done: 3, last: karachiMidnight('2027-04-15'), error: undefined })
    expect(runningDates('2026-10-01', 4, 'weeks', '2026-10-16')).toMatchObject({ done: 2, last: karachiMidnight('2026-10-22') })
    expect(runningDates('2026-10-20', 3, 'months', '2026-10-20')).toMatchObject({ done: 0, error: undefined })
    // The 31st falls back to the end of a shorter month.
    expect(runningDates('2026-01-31', 4, 'months', '2026-03-01').last).toBe(karachiMidnight('2026-04-30'))
  })

  it('refuses a date ahead, and one so old that nothing is left', () => {
    expect(runningDates('2026-10-21', 3, 'months', '2026-10-20').error).toBe('Pick today or an earlier day. If it has not started, choose New.')
    expect(runningDates('2026-01-01', 3, 'months', '2026-10-20').error).toBe('All 3 turns would be over by now. Check the date.')
  })

  it('shares the pot only when it divides', () => {
    expect(shareOf(100000, 10)).toEqual({ share: 10000, error: undefined })
    expect(shareOf(100000, 9).error).toBe('Rs 1,00,000 can’t be shared equally by 9 people.')
    expect(shareOf(100, 10).error).toMatch(/between/)
  })
})

const ids = ['boss', 'ali', 'sara'] as UserId[]
const kameti: Kameti = {
  id: 'k' as Kameti['id'], name: 'Office', managerId: ids[0]!, amount: 10000, frequencyValue: 1, frequencyUnit: 'months', memberCap: 3,
  memberIds: ids, memberOrder: ids, status: 'active', firstTurnDate: karachiMidnight('2026-01-01'), updatedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z', version: 3, schemaVersion: 1,
}

describe('starting a Kameti part-way', () => {
  beforeEach(async () => {
    await Promise.all(database.tables.map((table) => table.clear()))
  })

  it('is not finished while still collecting people, however old its date', () => {
    expect(isComplete({ ...kameti, status: 'processing' }, new Date('2030-01-01'))).toBe(false)
  })

  it('saves Start, the turns and one payment write for each turn, in that order', async () => {
    const running = { ...kameti, firstTurnDate: new Date(Date.now() - 40 * 86_400_000).toISOString() }
    await periodRepository.start(running, { 0: ids, 1: [ids[1]!] })
    const periods = await database.periods.orderBy('periodIndex').toArray()
    expect(periods.map((period) => ids.filter((id) => period.payments[id]?.status === 'paid'))).toEqual([ids, [ids[1]]])
    expect(periods[0]!.history).toHaveLength(3)
    const sent = (await database.syncOperations.toCollection().sortBy('createdAt')).map((operation) => operation.type)
    expect(sent).toEqual(['startKameti', 'savePeriod', 'savePeriod', 'markPayment', 'markPayment'])
  })
})
