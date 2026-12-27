import { expect, it } from 'vitest'
import { draw, lateText } from '../../src/features/kameti-manager-view/managerModel'

it('Draw keeps every person exactly once', () => {
  const people = Array.from({ length: 40 }, (_, index) => `p${index}`)
  const drawn = draw(people)
  expect([...drawn].sort()).toEqual([...people].sort())
  expect(draw(people, () => 0)).not.toEqual(people)
})

it('says "Due today" on the day and counts the days after', () => {
  expect(lateText('2026-10-15T00:00:00+05:00', new Date('2026-10-15T20:00:00+05:00'))).toBe('Due today')
  expect(lateText('2026-10-15T00:00:00+05:00', new Date('2026-10-18T09:00:00+05:00'))).toBe('3 days late')
})
