import { describe, expect, it } from 'vitest'
import { addFrequency, calculatePeriods, canStart, countPayments, getCountdown, getTurnTimeline, isComplete } from '../../src/core/engine/kametiEngine'
import { formatPakistanDate } from '../../src/core/dates/dateUtils'
import type { UserId } from '../../src/types/common'

const id = (value: string) => value as UserId

// All expected values are exact UTC instants — engine math is anchored to Asia/Karachi
// (UTC+5, no DST), so these assertions hold on any device timezone (plan WP-6.1).
const firstJanKarachi = '2026-01-01T00:00:00+05:00' // = 2025-12-31T19:00:00.000Z

describe('kametiEngine — Karachi-anchored periods', () => {
  const twoMemberMonthly = {
    memberOrder: [id('a'), id('b')],
    firstTurnDate: firstJanKarachi,
    frequencyValue: 1,
    frequencyUnit: 'months' as const,
  }

  it('starts each period at Karachi midnight, not device midnight', () => {
    const periods = calculatePeriods(twoMemberMonthly)
    expect(periods[0]?.startDate).toBe('2025-12-31T19:00:00.000Z')
    expect(periods[0]?.endDate).toBe('2026-01-31T19:00:00.000Z')
    expect(periods[1]?.startDate).toBe('2026-01-31T19:00:00.000Z')
  })

  it('clamps month-end cycles to the target month’s last day', () => {
    // Jan 31 23:00 Karachi; 2026 is not a leap year → next start is Feb 28 Karachi midnight.
    const kameti = { memberOrder: [id('a'), id('b')], firstTurnDate: '2026-01-31T18:00:00.000Z', frequencyValue: 1, frequencyUnit: 'months' as const }
    const periods = calculatePeriods(kameti)
    expect(periods[0]?.startDate).toBe('2026-01-30T19:00:00.000Z')
    expect(periods[1]?.startDate).toBe('2026-02-27T19:00:00.000Z')
  })

  it.each([
    ['2026-04-30', ['2026-04-30', '2026-05-30', '2026-06-30', '2026-07-30']],
    ['2026-02-28', ['2026-02-28', '2026-03-28', '2026-04-28', '2026-05-28']],
    ['2026-01-31', ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']],
  ])('keeps the day of the month for a first turn on %s', (first, expected) => {
    const kameti = { memberOrder: ['a', 'b', 'c', 'd'].map(id), firstTurnDate: `${first}T00:00:00+05:00`, frequencyValue: 1, frequencyUnit: 'months' as const }
    expect(calculatePeriods(kameti).map((turn) => turn.startDate)).toEqual(expected.map((day) => new Date(`${day}T00:00:00+05:00`).toISOString()))
  })

  it('steps weekly periods by whole Karachi days', () => {
    const kameti = { memberOrder: [id('a'), id('b'), id('c')], firstTurnDate: firstJanKarachi, frequencyValue: 1, frequencyUnit: 'weeks' as const }
    const starts = calculatePeriods(kameti).map((turn) => turn.startDate)
    expect(starts).toEqual(['2025-12-31T19:00:00.000Z', '2026-01-07T19:00:00.000Z', '2026-01-14T19:00:00.000Z'])
  })

  it('returns no periods before the first turn date is set', () => {
    expect(calculatePeriods({ memberOrder: [id('a')], firstTurnDate: undefined, frequencyValue: 1, frequencyUnit: 'days' })).toEqual([])
  })
})

describe('kametiEngine — turn states at exact boundaries', () => {
  const kameti = {
    memberOrder: [id('a'), id('b')],
    firstTurnDate: firstJanKarachi,
    frequencyValue: 1,
    frequencyUnit: 'months' as const,
    status: 'active' as const,
  }

  it('treats the start instant as current and the next start as an exclusive end', () => {
    const atStart = new Date('2025-12-31T19:00:00.000Z')
    expect(getTurnTimeline(kameti, atStart).map((turn) => turn.state)).toEqual(['current', 'upcoming'])
    const oneMsBefore = new Date('2025-12-31T18:59:59.999Z')
    expect(getTurnTimeline(kameti, oneMsBefore).map((turn) => turn.state)).toEqual(['upcoming', 'upcoming'])
    const atSecondStart = new Date('2026-01-31T19:00:00.000Z')
    expect(getTurnTimeline(kameti, atSecondStart).map((turn) => turn.state)).toEqual(['passed', 'current'])
  })

  it('reports mid-period references deterministically', () => {
    const turns = getTurnTimeline(kameti, new Date('2026-01-15T00:00:00.000Z'))
    expect(turns.map((turn) => turn.state)).toEqual(['current', 'upcoming'])
  })

  it('detects cycle completion only after every turn has passed', () => {
    expect(isComplete(kameti, new Date('2026-01-15T00:00:00.000Z'))).toBe(false)
    expect(isComplete(kameti, new Date('2026-03-01T00:00:00.000Z'))).toBe(true)
    expect(isComplete({ ...kameti, status: 'completed' as const }, new Date('2026-01-15T00:00:00.000Z'))).toBe(true)
  })
})

describe('kametiEngine — countdown in Karachi calendar days', () => {
  const start = '2026-01-15T00:00:00+05:00' // Jan 15, Karachi

  it('counts the same Karachi day as today even at 01:00 local', () => {
    // 2026-01-14T20:00:00Z is 01:00 on Jan 15 in Karachi.
    expect(getCountdown(start, new Date('2026-01-14T20:00:00.000Z'))).toEqual({ totalDays: 0, label: 'today' })
  })

  it('counts full calendar days and passed turns', () => {
    expect(getCountdown(start, new Date('2026-01-13T19:00:00.000Z')).totalDays).toBe(1)
    expect(getCountdown(start, new Date('2026-01-16T00:00:00.000Z')).label).toBe('passed')
  })
})

describe('kametiEngine — payments, starts, and formatting', () => {
  it('calculates countdown and payment totals', () => {
    expect(getCountdown('2026-01-10T00:00:00.000Z', new Date('2026-01-01T00:00:00.000Z')).totalDays).toBe(9)
    expect(countPayments({ a: { status: 'paid' }, b: { status: 'pending' } })).toEqual({ paid: 1, remaining: 1 })
  })
  it('supports full-cap and force starts', () => {
    expect(canStart({ status: 'processing', memberIds: [id('a')], memberCap: 2 })).toBe(false)
    expect(canStart({ status: 'processing', memberIds: [id('a')], memberCap: 2 }, true)).toBe(true)
    expect(canStart({ status: 'processing', memberIds: [], memberCap: 2 }, true)).toBe(false)
    expect(canStart({ status: 'active', memberIds: [id('a')], memberCap: 1 }, true)).toBe(false)
  })
  it('formats dates in Pakistan time regardless of the input’s UTC offset', () => {
    expect(formatPakistanDate('2026-01-01T22:00:00.000Z')).toBe('2 Jan 2026') // 03:00 Jan 2 in Karachi
    expect(formatPakistanDate('2026-01-01T18:00:00.000Z')).toBe('1 Jan 2026') // 23:00 Jan 1 in Karachi
  })
  it('preserves month-end cycles when adding frequencies directly', () => {
    expect(addFrequency(new Date('2026-01-31T00:00:00.000Z'), 2, 'months').toISOString()).toContain('2026-03-31')
  })
})
