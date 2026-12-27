import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { circleOf, contributorRow, dueLabel, headline, managedRow, sharedWith, turnLine, turnRows } from '../../src/features/dashboard/homeModel'
import type { KametiDetail } from '../../src/core/repository/kametiRepository'
import type { Kameti, Period } from '../../src/types/kameti'

const day = (date: string) => new Date(`${date}T09:00:00+05:00`)
const midnight = (date: string) => new Date(`${date}T00:00:00+05:00`).toISOString()
const IDS = ['tariq', 'bilal', 'me', 'ali']

const detail = (kameti: Partial<Kameti> = {}, payments: Record<string, 'paid' | 'pending'> = {}, periodStart = '2027-10-15'): KametiDetail => ({
  kameti: {
    id: 'k1', name: 'Office Kameti', managerId: 'tariq', amount: 10000, frequencyValue: 1, frequencyUnit: 'months', memberCap: 4,
    memberIds: IDS, memberOrder: IDS, memberNames: { tariq: 'Tariq', bilal: 'Bilal', me: 'Ayesha', ali: 'Ali' },
    status: 'active', firstTurnDate: midnight('2027-09-15'), updatedAt: midnight('2027-09-01'), createdAt: midnight('2027-09-01'), version: 1, schemaVersion: 1,
    ...kameti,
  } as Kameti,
  periods: Object.keys(payments).length
    ? [{ periodIndex: 1, turnHolderUid: 'bilal', startDate: midnight(periodStart), endDate: midnight('2027-11-15'), payments: Object.fromEntries(Object.entries(payments).map(([id, status]) => [id, { status }])) } as unknown as Period]
    : [],
  users: {},
})
const allPaid = { tariq: 'paid', bilal: 'paid', me: 'paid', ali: 'paid' } as const

// Dates carry their year only outside the current one.
beforeAll(() => vi.useFakeTimers({ now: new Date('2027-10-16T09:00:00+05:00') }))
afterAll(() => vi.useRealTimers())

describe('the middle of the circle', () => {
  it.each([
    ['my turn ahead', detail({}, allPaid), '2027-10-16', '30 days', 'until your turn', 'Rs 40,000 on 15 Nov'],
    ['one day left', detail({}, allPaid), '2027-11-14', '1 day', 'until your turn', 'Rs 40,000 on 15 Nov'],
    ['my turn starts today', detail(), '2027-11-15', 'Today', 'is your turn', 'Rs 40,000 comes to you'],
    ['my turn running', detail(), '2027-11-20', 'Now', 'is your turn', 'Rs 40,000 comes to you'],
    ['my turn over', detail({}, { ...allPaid, ali: 'pending' }), '2027-12-20', '3/4', 'paid', 'Bilal gets Rs 40,000'],
    ['still collecting people', detail({ status: 'processing', memberCap: 10 }), '2027-10-16', '4/10', 'joined', 'Rs 10,000 each'],
  ])('%s', (_name, kameti, today, big, small, line) => {
    expect(headline(kameti, 'me', day(today))).toEqual({ big, small, line })
  })
})

it('prices a recorded turn as it was, and one to come as it is now', () => {
  const running = detail({ amount: 20000 }, allPaid)
  running.periods[0]!.amount = 10000
  expect(headline(running, 'me', day('2027-10-16')).line).toBe('Rs 80,000 on 15 Nov')
  expect(headline(running, 'bilal', day('2027-10-16')).line).toBe('Rs 40,000 comes to you')
})

describe('the circle', () => {
  it('starts with whoever comes after the person in front, with the turn holder tagged', () => {
    const others = circleOf(detail({}, { ...allPaid, ali: 'pending' }), 'me', 'me', day('2027-10-16'))
    expect(others.map((person) => [person.name, person.state, person.tag])).toEqual([
      ['Ali', 'late', undefined],
      ['Tariq', 'paid', undefined],
      ['Bilal', 'turn', 'Bilal’s turn'],
    ])
  })

  it('shows the seats still open', () => {
    expect(circleOf(detail({ status: 'processing', memberCap: 6 }), 'me', 'me', day('2027-10-16')).filter((person) => person.state === 'open')).toHaveLength(2)
  })
})

describe('labels', () => {
  it('says Due on the first day and counts the days after it', () => {
    const start = midnight('2027-10-15')
    expect(['2027-10-15', '2027-10-16', '2027-10-18'].map((date) => dueLabel(start, day(date)))).toEqual(['Due', '1 day late', '3 days late'])
  })

  it('describes a Kameti I run and one I pay into', () => {
    const late = detail({}, { ...allPaid, me: 'pending', ali: 'pending' })
    expect(managedRow(late, day('2027-10-15'))).toMatchObject({ subtitle: '2 of 4 paid', badge: { text: '2 due' } })
    expect(contributorRow(late, 'me', day('2027-10-16'))).toMatchObject({ subtitle: 'Your turn in 30 days', ring: { text: '30 d' }, badge: { text: '1 day late' } })
  })

  it('gives each person their turn', () => {
    const kameti = detail()
    const today = day('2027-10-16')
    expect(['tariq', 'bilal', 'ali'].map((id) => turnLine(kameti, id, today))).toEqual(['Turn: 15 September, done', 'Gets the money now', 'Turn: 15 December'])
    expect(turnRows(kameti, 'me', today).map((row) => `${row.name}: ${row.badge.text}`)).toEqual(['Tariq: 15 Sep, done', 'Bilal: Gets it now', 'You: 15 Nov', 'Ali: 15 Dec'])
  })

  it('names the other Kametis shared with a person', () => {
    const other = detail({ id: 'k2' as Kameti['id'], name: 'Gulshan Family' })
    expect(sharedWith([detail(), other], 'k1', 'ali')).toEqual(['Gulshan Family'])
    expect(sharedWith([detail(), other], 'k1', 'stranger')).toEqual([])
  })
})
