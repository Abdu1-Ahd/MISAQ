import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { KametiDetail } from '../../src/core/repository/types'

const ensurePeriods = vi.hoisted(() => vi.fn(async () => undefined))
const detail = { kameti: { id: 'k1', managerId: 'm', memberIds: ['m'], memberOrder: ['m'], status: 'active' }, periods: [], users: {} } as unknown as KametiDetail
vi.mock('../../src/core/repository/periodRepository', () => ({ periodRepository: { ensurePeriods } }))
vi.mock('../../src/core/repository/kametiRepository', () => {
  const observe = <T,>(value: T) => () => ({ subscribe: (next: (value: T) => void) => (next(value), { unsubscribe: () => undefined }) })
  return { kametiRepository: { observeDetail: observe(detail), observeDashboardDetails: observe([detail]) } }
})

const { useAuthStore } = await import('../../src/features/auth/authStore')
const { useKameti } = await import('../../src/features/kameti-shared/useKameti')
const { useDashboard } = await import('../../src/features/dashboard/DashboardScreen')

const timezone = process.env.TZ
beforeEach(() => {
  process.env.TZ = 'Europe/London'
  ensurePeriods.mockClear()
  vi.useFakeTimers()
  vi.setSystemTime('2027-01-14T18:59:50.000Z') // 10 seconds before midnight in Karachi, early evening in London
  useAuthStore.setState({ uid: 'm' })
})
afterEach(() => {
  vi.useRealTimers()
  if (timezone === undefined) delete process.env.TZ
  else process.env.TZ = timezone
})

it.each<[string, () => unknown]>([
  ['an open Kameti', () => useKameti('k1')],
  ['Home', () => useDashboard()],
])('records the new turn at midnight in Pakistan, wherever the phone is: %s', (_, hook) => {
  renderHook(hook)
  expect(new Date().getHours()).toBe(18) // the timezone change took effect
  expect(ensurePeriods).toHaveBeenCalledTimes(1)
  act(() => void vi.advanceTimersByTime(30_000))
  expect(ensurePeriods).toHaveBeenCalledTimes(2)
})
