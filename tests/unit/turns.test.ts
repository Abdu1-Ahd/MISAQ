import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { periodConverter } from '../../src/core/firebase/converters'
import { periodRoster } from '../../src/core/engine/kametiEngine'
import { currentPeriodOf } from '../../src/features/kameti-shared/useKameti'
import type { Period } from '../../src/types/kameti'
import type { UserId } from '../../src/types/common'

const ids = (...names: string[]) => names as UserId[]
const period = (index: number, startDate: string, endDate: string) =>
  ({ periodIndex: index, startDate, endDate, payments: { a: { status: 'paid' }, gone: { status: 'pending' } } }) as unknown as Period

describe('turn records', () => {
  const first = period(0, '2026-01-01T00:00:00.000Z', '2026-02-01T00:00:00.000Z')
  const second = period(1, '2026-02-01T00:00:00.000Z', '2026-03-01T00:00:00.000Z')

  it('keeps the last turn current once every turn has ended, so a late payment can be marked', () => {
    expect(currentPeriodOf([first, second], new Date('2025-12-01'))).toBeUndefined()
    expect(currentPeriodOf([first, second], new Date('2026-01-15'))?.periodIndex).toBe(0)
    expect(currentPeriodOf([first, second], new Date('2026-06-01'))?.periodIndex).toBe(1)
  })

  it('drops a removed member from the running turn but keeps them in an ended one', () => {
    expect(periodRoster(ids('a'), first, new Date('2026-01-15'))).toEqual(['a'])
    expect(periodRoster(ids('a'), first, new Date('2026-02-15'))).toEqual(['a', 'gone'])
  })

  it('reads a server period back with its dates as text and its amount', () => {
    const at = Timestamp.fromDate(new Date('2026-01-01T00:00:00.000Z'))
    const read = periodConverter.fromFirestore({
      data: () => ({ id: 'k-0', kametiId: 'k', periodIndex: 0, turnHolderUid: 'a', managerId: 'a', memberIds: ['a'], amount: 5000, startDate: at, endDate: at, createdAt: at, payments: { a: { status: 'paid', updatedAt: at } } }),
    })
    expect(read).toMatchObject({ amount: 5000, startDate: '2026-01-01T00:00:00.000Z', payments: { a: { updatedAt: '2026-01-01T00:00:00.000Z' } } })
  })
})
