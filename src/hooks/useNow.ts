import { useEffect, useState } from 'react'
import { todayInPakistan } from '../core/dates/dateUtils'

/**
 * One shared clock for all countdowns on a screen (PRD §4.12: no per-item timers).
 * Checks every 30s, only while the document is visible, but the value changes only with the day in Pakistan:
 * turns start and end at midnight there, so nothing a screen derives from it can change in between.
 */
type TickListener = (now: Date) => void

const listeners = new Set<TickListener>()
let intervalId: number | undefined

const REFRESH_MS = 30_000

function notifyAll() {
  const now = new Date()
  for (const listener of listeners) listener(now)
}

function onVisibilityChange() {
  if (document.hidden) {
    if (intervalId !== undefined) {
      window.clearInterval(intervalId)
      intervalId = undefined
    }
  } else {
    notifyAll()
    if (intervalId === undefined) intervalId = window.setInterval(notifyAll, REFRESH_MS)
  }
}

function ensureClock() {
  if (listeners.size > 1 || intervalId !== undefined) return
  document.addEventListener('visibilitychange', onVisibilityChange)
  intervalId = window.setInterval(notifyAll, REFRESH_MS)
}

function maybeStopClock() {
  if (listeners.size > 0 || intervalId === undefined) return
  window.clearInterval(intervalId)
  intervalId = undefined
  document.removeEventListener('visibilitychange', onVisibilityChange)
}

export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const listener: TickListener = (next) => setNow((previous) => (todayInPakistan(previous) === todayInPakistan(next) ? previous : next))
    listeners.add(listener)
    ensureClock()
    return () => {
      listeners.delete(listener)
      maybeStopClock()
    }
  }, [])
  return now
}
