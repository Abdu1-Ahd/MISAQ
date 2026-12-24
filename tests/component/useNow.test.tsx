import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useNow } from '../../src/hooks/useNow'

afterEach(() => vi.useRealTimers())

describe('useNow', () => {
  it('keeps the same value all day, and changes at midnight in Pakistan', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-10T18:00:00.000Z')) // 23:00 in Karachi
    const { result } = renderHook(() => useNow())
    const first = result.current

    act(() => void vi.advanceTimersByTime(59 * 60_000))
    expect(result.current).toBe(first)

    act(() => void vi.advanceTimersByTime(90_000))
    expect(result.current).not.toBe(first)
    expect(result.current.getTime()).toBeGreaterThanOrEqual(Date.parse('2026-03-10T19:00:00.000Z'))
  })
})
