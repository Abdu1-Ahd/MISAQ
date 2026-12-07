import { useEffect, useState } from 'react'

/**
 * One shared clock for all countdowns on a screen (PRD §4.12: no per-item timers).
 * Ticks every 30s, only while the document is visible.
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
    listeners.add(setNow)
    ensureClock()
    return () => {
      listeners.delete(setNow)
      maybeStopClock()
    }
  }, [])
  return now
}
