// What a member's Kameti screen says. Plain functions over one Kameti on this phone.
import { getCountdown, getOwnTurn, getTurnTimeline } from '../../core/engine/kametiEngine'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { currentPeriodOf, formatDayMonth, isFinished, turnAmount, turnLabel } from '../kameti-shared/useKameti'
import { days, longDay, nameIn } from '../dashboard/homeModel'
import { lateText } from '../kameti-manager-view/managerModel'
import type { KametiDetail } from '../../core/repository/kametiRepository'
import type { Kameti } from '../../types/kameti'
import type { UserId } from '../../types/common'

/** "each month", "every 2 weeks". */
export const eachText = ({ frequencyUnit, frequencyValue }: Pick<Kameti, 'frequencyUnit' | 'frequencyValue'>): string =>
  frequencyValue === 1 ? `each ${frequencyUnit.slice(0, -1)}` : `every ${frequencyValue} ${frequencyUnit}`

export interface MemberWords {
  /** Phone title and the line under it. */
  title: string
  subtitle: string
  /** The middle of the circle. */
  big: string
  small: string
  heading: string
  line?: string
  /** True when what I owe matters more than the heading. */
  payFirst?: boolean
  payment?: { paid: true; label: string; by: string } | { paid: false; amount: string; late: string; holder: string; gets: string }
}

export function memberWords(detail: KametiDetail, uid: string, now: Date, justJoined = false): MemberWords {
  const { kameti, periods } = detail
  if (kameti.status === 'processing') {
    const joined = kameti.memberIds.length
    const open = Math.max(0, kameti.memberCap - joined)
    const manager = nameIn(detail, kameti.managerId, uid)
    return {
      title: justJoined ? 'You’re in' : kameti.name,
      subtitle: justJoined ? kameti.name : kameti.firstTurnDate ? 'Already running' : 'Waiting to start',
      big: `${joined}/${kameti.memberCap}`,
      small: 'joined',
      heading: justJoined ? 'You have your seat' : open === 0 ? 'Every seat is taken' : `${open} ${open === 1 ? 'seat is' : 'seats are'} still open`,
      line: `You’ll see your turn date once ${manager} starts.`,
    }
  }

  const timeline = getTurnTimeline(kameti, now)
  const period = currentPeriodOf(periods, now)
  const own = getOwnTurn(timeline, uid as UserId)
  const count = timeline.length
  // A turn already recorded keeps the price it was recorded at.
  const pot = own ? formatCurrency(turnAmount(kameti, periods.find((entry) => entry.periodIndex === own.periodIndex)) * kameti.memberOrder.length) : ''
  const place = own ? `${longDay.format(new Date(own.startDate))}, turn ${own.periodIndex + 1} of ${count}` : undefined

  const mine = period?.payments[uid as UserId]
  const payment: MemberWords['payment'] = !period || !mine
    ? undefined
    : mine.status === 'paid'
      ? { paid: true, label: `Your ${turnLabel(kameti, period.startDate)} payment`, by: `Recorded by ${nameIn(detail, mine.updatedBy ?? kameti.managerId, uid)}${mine.updatedAt ? `, ${formatDayMonth(mine.updatedAt)}` : ''}` }
      : { paid: false, amount: formatCurrency(turnAmount(kameti, period)), late: lateText(period.startDate, now), holder: kameti.managerId, gets: period.turnHolderUid }
  // By the dates, not by the records: a member's phone may not have them yet.
  const notStarted = !timeline[0] || Date.parse(timeline[0].startDate) > now.getTime()
  const base = { title: kameti.name, subtitle: period ? turnLabel(kameti, period.startDate) : notStarted ? 'Starts soon' : '', payment }

  if (isFinished(kameti, now)) return { ...base, big: `${count}/${count}`, small: 'turns done', heading: 'All turns are done', line: 'This Kameti is in the Archive.' }
  if (notStarted) {
    const first = timeline[0]
    return { ...base, big: first ? formatDayMonth(first.startDate) : 'Soon', small: 'first turn', heading: own ? `You get ${pot}` : 'Not started yet', line: place }
  }
  if (!own) return { ...base, big: `${timeline.filter((turn) => turn.state === 'passed').length}/${count}`, small: 'turns done', heading: 'You are not in the turn list' }
  if (own.state === 'current') {
    return { ...base, title: 'Your turn', subtitle: `${kameti.name}, ${turnLabel(kameti, own.startDate)}`, big: pot, small: 'comes to you', heading: 'It is your turn', line: `${pot}, ${formatDayMonth(own.startDate)}` }
  }
  if (own.state === 'passed') {
    return {
      ...base,
      big: `${timeline.filter((turn) => turn.state === 'passed').length}/${count}`,
      small: 'turns done',
      heading: `You had your turn on ${longDay.format(new Date(own.startDate))}`,
      line: `Keep paying ${formatCurrency(kameti.amount)} ${eachText(kameti)} until everyone has had theirs.`,
    }
  }
  return { ...base, big: days(getCountdown(own.startDate, now).totalDays), small: 'until your turn', heading: `You get ${pot}`, line: place, payFirst: payment?.paid === false }
}
