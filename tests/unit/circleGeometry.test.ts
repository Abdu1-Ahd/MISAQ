import { describe, expect, it } from 'vitest'
import { circleLayout } from '../../src/components/circle/geometry'

describe('circle layout', () => {
  it('keeps the front place for the sheet and spaces everyone else round the circle', () => {
    const { slots, more } = circleLayout(3)
    expect(more).toBeUndefined()
    expect(slots).toHaveLength(3)
    // Left, top (farthest and smallest), right.
    expect(slots.map((slot) => [Math.round(slot.x) + 0, Math.round(slot.y) + 0])).toEqual([[1, 0], [0, -1], [-1, 0]])
    expect(slots[1]!.size).toBeLessThan(slots[0]!.size)
  })

  it('shows 8 bubbles on a phone, then one "+N" at the far side', () => {
    expect(circleLayout(7).more).toBeUndefined()
    const { slots, more } = circleLayout(9) // 10 members
    expect(slots).toHaveLength(6)
    expect(more).toMatchObject({ count: 3 })
    expect(more!.y).toBeCloseTo(-1)
  })

  it('shows 14 on a computer, with the front on the right', () => {
    expect(circleLayout(13, true).more).toBeUndefined()
    const { slots, more } = circleLayout(39, true)
    expect(slots).toHaveLength(12)
    expect(more).toMatchObject({ count: 27 })
    expect(more!.x).toBeCloseTo(-1)
  })

  it('has no one to place in an empty list', () => {
    expect(circleLayout(0).slots).toEqual([])
  })
})
