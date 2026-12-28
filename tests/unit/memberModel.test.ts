import { describe, expect, it } from 'vitest'
import { memberWords } from '../../src/features/kameti-contributor-view/memberModel'
import type { KametiDetail } from '../../src/core/repository/kametiRepository'
import type { Kameti, Period } from '../../src/types/kameti'
import type { UserId } from '../../src/types/common'

const ids = ['boss', 'me', 'third'] as UserId[]
const kameti = (over: Partial<Kameti> = {}): Kameti => ({
  id: 'k' as Kameti['id'], name: 'Office', managerId: ids[0]!, amount: 10000, frequencyValue: 1, frequencyUnit: 'months', memberCap: 3,
  memberIds: [...ids], memberOrder: [...ids], memberNames: { boss: 'Tariq', me: 'Sara', third: 'Ali' }, status: 'active',
  firstTurnDate: '2026-03-15T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z', version: 1, schemaVersion: 1, ...over,
})
const period = (index: number, start: string, status: 'paid' | 'pending', amount = 10000): Period => ({
  id: `k-${index}` as never, kametiId: 'k' as never, periodIndex: index, turnHolderUid: ids[index]!, managerId: ids[0]!, memberIds: [...ids], amount,
  startDate: start, endDate: start, createdAt: start,
  payments: { me: status === 'paid' ? { status, updatedBy: ids[0]!, updatedAt: start } : { status } } as Period['payments'],
})
const detail = (k: Kameti, periods: Period[] = []): KametiDetail => ({ kameti: k, periods, users: {} })
const march = '2026-03-15T00:00:00.000Z'
const april = '2026-04-15T00:00:00.000Z'

describe('a member’s words', () => {
  it('before Start: how many seats are open', () => {
    const waiting = kameti({ status: 'processing', memberCap: 4, firstTurnDate: undefined })
    const words = memberWords(detail(waiting), 'me', new Date(march))
    expect(words).toMatchObject({ big: '3/4', heading: '1 seat is still open', subtitle: 'Waiting to start', line: 'You’ll see your turn date once Tariq starts.' })
    expect(memberWords(detail(waiting), 'me', new Date(march), true)).toMatchObject({ title: 'You’re in', heading: 'You have your seat' })
  })

  it('before the first turn: its date', () => {
    expect(memberWords(detail(kameti()), 'me', new Date('2026-03-01T00:00:00.000Z'))).toMatchObject({ big: '15 Mar', small: 'first turn', heading: 'You get Rs 30,000' })
  })

  it('waiting and paid: days, money and who recorded it', () => {
    const words = memberWords(detail(kameti(), [period(0, march, 'paid')]), 'me', new Date('2026-03-20T07:00:00.000Z'))
    expect(words).toMatchObject({ small: 'until your turn', heading: 'You get Rs 30,000', line: '15 April, turn 2 of 3', payment: { paid: true, label: 'Your March payment', by: 'Recorded by Tariq, 15 Mar' } })
    expect(words.payFirst).toBeFalsy()
  })

  it('waiting and not paid: due today, then days late', () => {
    const due = memberWords(detail(kameti(), [period(0, march, 'pending')]), 'me', new Date('2026-03-15T07:00:00.000Z'))
    expect(due).toMatchObject({ payFirst: true, payment: { paid: false, amount: 'Rs 10,000', late: 'Due today', holder: 'boss', gets: 'boss' } })
    expect(memberWords(detail(kameti(), [period(0, march, 'pending')]), 'me', new Date('2026-03-18T07:00:00.000Z')).payment).toMatchObject({ late: '3 days late' })
  })

  it('on my turn, the payout keeps the recorded price and my own payment still shows', () => {
    const words = memberWords(detail(kameti({ amount: 20000 }), [period(1, april, 'pending')]), 'me', new Date('2026-04-16T07:00:00.000Z'))
    expect(words).toMatchObject({ title: 'Your turn', big: 'Rs 30,000', small: 'comes to you', payment: { paid: false, amount: 'Rs 10,000' } })
  })

  it('after my turn: keep paying', () => {
    const words = memberWords(detail(kameti()), 'me', new Date('2026-05-20T07:00:00.000Z'))
    expect(words).toMatchObject({ big: '2/3', small: 'turns done', heading: 'You had your turn on 15 April', line: 'Keep paying Rs 10,000 each month until everyone has had theirs.' })
  })

  it('finished', () => {
    expect(memberWords(detail(kameti()), 'me', new Date('2027-01-01T00:00:00.000Z'))).toMatchObject({ big: '3/3', line: 'This Kameti is in the Archive.' })
  })
})
