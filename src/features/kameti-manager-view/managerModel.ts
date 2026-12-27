// What the organiser's screens say. Plain functions over one Kameti on this phone.
import { getTurnTimeline } from '../../core/engine/kametiEngine'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { formatDayMonth, frequencyLabel, isFinished, paymentSummary, turnAmount, turnLabel } from '../kameti-shared/useKameti'
import { dueLabel, nameIn } from '../dashboard/homeModel'
import type { KametiDetail } from '../../core/repository/kametiRepository'
import type { Period } from '../../types/kameti'
import type { UserId } from '../../types/common'

/** The front place when the sheet's edge holds an open seat rather than a person. */
export const OPEN_FRONT = 'open'

/** Who sits on the sheet's edge: me, or whoever has the turn when the organiser is not a member. */
export function frontOf({ kameti }: KametiDetail, uid: string, period: Period | undefined): string {
  return kameti.memberIds.some((id) => id === uid) ? uid : (period?.turnHolderUid ?? kameti.memberOrder[0] ?? uid)
}

/** Everyone in a turn: those still to pay first, each group in turn order. */
export function paymentList(detail: KametiDetail, period: Period | undefined, now: Date) {
  const { roster, paid, total } = paymentSummary(detail.kameti, period, now)
  const isPaid = (member: UserId) => period?.payments[member]?.status === 'paid'
  return { paid, total, due: roster.filter((member) => !isPaid(member)), done: roster.filter(isPaid) }
}

/** "Due today" or "3 days late", as said about one person. */
export const lateText = (start: string, now: Date): string => {
  const label = dueLabel(start, now)
  return label === 'Due' ? 'Due today' : label
}

/** The words for one turn: the middle of the circle, the money and who gets it. */
export function turnWords(detail: KametiDetail, period: Period | undefined, uid: string, now: Date) {
  const { kameti } = detail
  const share = formatCurrency(kameti.amount)
  const terms = `${frequencyLabel(kameti)}, ${share} each`
  // Still collecting people: there are no turns to talk about yet.
  if (kameti.status === 'processing') return { big: `${kameti.memberIds.length}/${kameti.memberCap}`, small: 'joined', amount: share, who: terms, title: kameti.name, place: terms, month: terms }
  const timeline = getTurnTimeline(kameti, now)
  const gets = (member: string) => {
    const name = nameIn(detail, member, uid)
    return `${name} ${name === 'You' ? 'get' : 'gets'}`
  }
  if (!period) {
    const first = timeline[0]
    const pot = formatCurrency(kameti.amount * kameti.memberOrder.length)
    return {
      big: first ? formatDayMonth(first.startDate) : 'Soon',
      small: 'first turn',
      amount: pot,
      who: first ? `${gets(first.userId)} it, ${formatDayMonth(first.startDate)}` : `${share} each`,
      title: first ? `${gets(first.userId)} ${pot}` : kameti.name,
      place: terms,
      month: terms,
    }
  }
  const { paid, total } = paymentSummary(kameti, period, now)
  const pot = formatCurrency(turnAmount(kameti, period) * total)
  const next = timeline[period.periodIndex + 1]
  const all = paid === total
  return {
    big: `${paid}/${total}`,
    small: all ? 'all paid' : 'paid',
    amount: pot,
    who: all && next ? `Next is ${nameIn(detail, next.userId, uid)}, ${formatDayMonth(next.startDate)}` : `${gets(period.turnHolderUid)} it, ${formatDayMonth(period.startDate)}`,
    title: `${gets(period.turnHolderUid)} ${pot}`,
    place: `${turnLabel(kameti, period.startDate)}, turn ${period.periodIndex + 1} of ${timeline.length}`,
    month: turnLabel(kameti, period.startDate),
  }
}

/** The coloured line under a person: what they owe or have paid this turn. */
export function personStatus(detail: KametiDetail, period: Period | undefined, id: string, now: Date): { text: string; tone: 'turn' | 'paid' | 'due' | 'late' } | undefined {
  if (!period) return undefined
  if (period.turnHolderUid === id && !isFinished(detail.kameti, now)) return { text: 'Gets the money now', tone: 'turn' }
  const status = period.payments[id as UserId]?.status
  if (!status) return undefined
  if (status === 'paid') return { text: `Paid for ${turnLabel(detail.kameti, period.startDate)}`, tone: 'paid' }
  const text = lateText(period.startDate, now)
  return { text, tone: text === 'Due today' ? 'due' : 'late' }
}

/** After Start only someone still waiting for their turn can leave, and two people must remain (PRD F-18). */
export function canRemove(detail: KametiDetail, member: string, uid: string, now: Date): boolean {
  const { kameti } = detail
  if (kameti.managerId !== uid || member === kameti.managerId) return false
  if (kameti.status === 'processing') return true
  return kameti.status === 'active' && kameti.memberOrder.length > 2 && getTurnTimeline(kameti, now).some((turn) => turn.userId === member && turn.state === 'upcoming')
}

/** "Draw": everyone once, in a random order. */
export function draw<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const next = [...items]
  for (let last = next.length - 1; last > 0; last -= 1) {
    const at = Math.floor(random() * (last + 1))
    ;[next[last], next[at]] = [next[at]!, next[last]!]
  }
  return next
}
