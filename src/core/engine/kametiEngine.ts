import { addDays, addMonths, addWeeks, differenceInCalendarDays, format, getDaysInMonth, isLastDayOfMonth, parseISO, setDate } from 'date-fns'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'
import { APP_TIMEZONE } from '../config/constants'
import type { Kameti, Period } from '../../types/kameti'
import type { PaymentMap } from '../../types/payment'
import type { UserId } from '../../types/common'

export type TurnState = 'upcoming' | 'current' | 'passed'

export interface TurnSummary {
  userId: UserId
  periodIndex: number
  startDate: string
  endDate: string
  state: TurnState
}

export interface Countdown { totalDays: number; label: 'before' | 'today' | 'passed' }

/** Adds one frequency step on Karachi wall-clock fields, clamping month-end (Jan 31 + 1mo → Feb 28). */
export function addFrequency(date: Date, value: number, unit: Kameti['frequencyUnit']): Date {
  if (unit === 'days') return addDays(date, value)
  if (unit === 'weeks') return addWeeks(date, value)
  const result = addMonths(date, value)
  return isLastDayOfMonth(date) ? setDate(result, getDaysInMonth(result)) : result
}

/**
 * The absolute instant of Karachi midnight on the calendar day `periodIndex * frequency`
 * steps after the first turn. All period boundaries are anchored to Asia/Karachi (plan WP-6.1)
 * so every device computes identical timelines regardless of its own timezone.
 */
function periodStartInstant(firstTurnDate: string, periodIndex: number, frequencyValue: number, frequencyUnit: Kameti['frequencyUnit']): Date {
  const karachiWallClock = toZonedTime(parseISO(firstTurnDate), APP_TIMEZONE)
  const shifted = addFrequency(karachiWallClock, periodIndex * frequencyValue, frequencyUnit)
  return fromZonedTime(`${format(shifted, 'yyyy-MM-dd')}T00:00:00`, APP_TIMEZONE)
}

export function calculatePeriods(kameti: Pick<Kameti, 'memberOrder' | 'firstTurnDate' | 'frequencyValue' | 'frequencyUnit'>): TurnSummary[] {
  if (!kameti.firstTurnDate) return []
  return kameti.memberOrder.map((userId, periodIndex) => {
    const start = periodStartInstant(kameti.firstTurnDate!, periodIndex, kameti.frequencyValue, kameti.frequencyUnit)
    const end = periodStartInstant(kameti.firstTurnDate!, periodIndex + 1, kameti.frequencyValue, kameti.frequencyUnit)
    return { userId, periodIndex, startDate: start.toISOString(), endDate: end.toISOString(), state: 'upcoming' as const }
  })
}

export function getTurnTimeline(kameti: Pick<Kameti, 'memberOrder' | 'firstTurnDate' | 'frequencyValue' | 'frequencyUnit'>, referenceDate: Date): TurnSummary[] {
  return calculatePeriods(kameti).map((turn) => {
    const state: TurnState =
      referenceDate.getTime() < Date.parse(turn.startDate)
        ? 'upcoming'
        : referenceDate.getTime() < Date.parse(turn.endDate)
          ? 'current'
          : 'passed'
    return { ...turn, state }
  })
}

/** Days until the turn's start, counted in Asia/Karachi calendar days. */
export function getCountdown(startDate: string, referenceDate: Date): Countdown {
  const karachiStart = toZonedTime(parseISO(startDate), APP_TIMEZONE)
  const karachiNow = toZonedTime(referenceDate, APP_TIMEZONE)
  const days = differenceInCalendarDays(karachiStart, karachiNow)
  return { totalDays: days, label: days > 0 ? 'before' : days === 0 ? 'today' : 'passed' }
}

export function countPayments(payments: PaymentMap): { paid: number; remaining: number } {
  const paid = Object.values(payments).filter((payment) => payment.status === 'paid').length
  return { paid, remaining: Object.keys(payments).length - paid }
}

/** Who a turn's record is about: today's members while it runs, everyone recorded once it has ended (removals keep the past). */
export function periodRoster(memberOrder: UserId[], period: Pick<Period, 'endDate' | 'payments'> | undefined, referenceDate: Date): UserId[] {
  if (!period || referenceDate.getTime() < Date.parse(period.endDate)) return memberOrder
  const recorded = Object.keys(period.payments) as UserId[]
  return [...memberOrder.filter((member) => recorded.includes(member)), ...recorded.filter((member) => !memberOrder.includes(member))]
}

export function getOwnTurn(timeline: TurnSummary[], userId: UserId): TurnSummary | undefined {
  return timeline.find((turn) => turn.userId === userId)
}

export function isComplete(kameti: Pick<Kameti, 'status' | 'memberOrder' | 'firstTurnDate' | 'frequencyValue' | 'frequencyUnit'>, referenceDate: Date): boolean {
  if (kameti.status === 'completed') return true
  const timeline = getTurnTimeline(kameti, referenceDate)
  return timeline.length > 0 && timeline.every((turn) => turn.state === 'passed')
}

export function canStart(kameti: Pick<Kameti, 'status' | 'memberIds' | 'memberCap'>, force = false): boolean {
  return kameti.status === 'processing' && kameti.memberIds.length > 0 && (force || kameti.memberIds.length >= kameti.memberCap)
}

export function periodFromTurn(kameti: Kameti, turn: TurnSummary, createdAt: string): Period {
  return {
    id: `${kameti.id}-${turn.periodIndex}` as Period['id'],
    kametiId: kameti.id,
    periodIndex: turn.periodIndex,
    turnHolderUid: turn.userId,
    managerId: kameti.managerId,
    memberIds: kameti.memberIds,
    startDate: turn.startDate,
    endDate: turn.endDate,
    payments: {},
    amount: kameti.amount,
    createdAt,
  }
}
