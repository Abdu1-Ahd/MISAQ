// A Kameti already running on paper: its dates and share. Plain functions.
import { getTurnTimeline } from '../../core/engine/kametiEngine'
import { todayInPakistan } from '../../core/dates/dateUtils'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { amountError } from './KametiFields'
import type { FrequencyUnit } from '../../types/kameti'
import type { UserId } from '../../types/common'

/** Karachi midnight of a yyyy-mm-dd day, as an ISO instant. */
export const karachiMidnight = (day: string): string => new Date(`${day}T00:00:00+05:00`).toISOString()

/** A real yyyy-mm-dd day. A typed year can run to six digits, and saved text can be anything. */
export const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value))

/** What each member pays, when the pot is what the organiser knows. */
export function shareOf(pot: number, members: number): { share: number; error?: string } {
  const share = pot / members
  if (!Number.isInteger(share)) return { share: Math.floor(share), error: `${formatCurrency(pot)} can’t be shared equally by ${members} people.` }
  return { share, error: amountError(share) }
}

/** Turns already over, the date of the last one, and why the first date cannot be right. */
export function runningDates(day: string, members: number, frequencyUnit: FrequencyUnit, today = todayInPakistan()) {
  const turns = getTurnTimeline(
    { memberOrder: Array<UserId>(members).fill('' as UserId), firstTurnDate: karachiMidnight(day), frequencyValue: 1, frequencyUnit },
    new Date(`${today}T12:00:00+05:00`),
  )
  const done = turns.filter((turn) => turn.state === 'passed').length
  const error =
    day > today
      ? 'Pick today or an earlier day. If it has not started, choose New.'
      : done === members
        ? `All ${members} turns would be over by now. Check the date.`
        : undefined
  return { done, last: turns.at(-1)!.startDate, error }
}
