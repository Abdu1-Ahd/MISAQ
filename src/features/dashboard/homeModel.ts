// What Home, the person view and All turns show. Plain functions over the Kametis on this phone.
import { useEffect, useMemo, useState } from 'react'
import { kametiRepository, type KametiDetail } from '../../core/repository/kametiRepository'
import { periodRepository } from '../../core/repository/periodRepository'
import { userRepository } from '../../core/repository/userRepository'
import type { UserProfile } from '../../types/user'
import { getCountdown, getOwnTurn, getTurnTimeline, type TurnSummary } from '../../core/engine/kametiEngine'
import { APP_TIMEZONE } from '../../core/config/constants'
import { todayInPakistan } from '../../core/dates/dateUtils'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { useAuthStore } from '../auth/authStore'
import { useNow } from '../../hooks/useNow'
import { currentPeriodOf, formatDayMonth, isFinished, paymentSummary, turnAmount } from '../kameti-shared/useKameti'
import { AVATARS } from '../../components/circle/avatars'
import type { SeatState } from '../../components/circle/Seat'
import type { PictureName } from '../../core/config/constants'
import type { BadgeTone } from '../../components'
import type { UserId } from '../../types/common'
import { lastSeen } from '../../core/repository/lastSeen'

/** Every Kameti this person runs or is in, live, split the way Home lists them. */
export function useDashboard() {
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const now = useNow()
  const [details, setDetails] = useState<KametiDetail[] | null>(() => (lastSeen.get(`home:${uid}`) as KametiDetail[] | undefined) ?? null)
  const [me, setMe] = useState<UserProfile>()

  useEffect(() => {
    if (uid) void userRepository.getById(uid).then(setMe)
  }, [uid])

  useEffect(() => {
    if (!uid) return
    const subscription = kametiRepository.observeDashboardDetails(uid).subscribe((next) => {
      lastSeen.set(`home:${uid}`, next)
      // Home already holds each Kameti, so even its first open draws at once.
      for (const detail of next) lastSeen.set(`kameti:${uid}:${detail.kameti.id}`, detail)
      setDetails(next)
    })
    return () => subscription.unsubscribe()
  }, [uid])

  // Turns are recorded for every Kameti this Manager runs, not only the one they happen to open.
  const day = todayInPakistan()
  useEffect(() => {
    for (const { kameti } of details ?? []) if (kameti.managerId === uid) void periodRepository.ensurePeriods(kameti, new Date())
  }, [details, uid, day])

  return useMemo(() => {
    const open = (details ?? []).filter((detail) => !isFinished(detail.kameti, now))
    const turnTime = ({ kameti }: KametiDetail) => {
      const turn = uid && kameti.status === 'active' ? getOwnTurn(getTurnTimeline(kameti, now), uid) : undefined
      return turn && turn.state !== 'passed' ? Date.parse(turn.startDate) : Number.MAX_SAFE_INTEGER
    }
    return {
      uid,
      now,
      details,
      managed: open.filter(({ kameti }) => kameti.managerId === uid),
      // Closest upcoming personal turn first (F-05).
      contributing: open.filter(({ kameti }) => kameti.managerId !== uid).sort((a, b) => turnTime(a) - turnTime(b)),
      finished: (details ?? []).filter(({ kameti }) => isFinished(kameti, now)),
      name: me?.displayName,
      picture: me?.picture ? AVATARS[me.picture] : undefined,
      /** The Kameti in the circle: the one where my own turn comes soonest, else a running one. */
      featured: [...open].sort((a, b) => turnTime(a) - turnTime(b) || Number(a.kameti.status !== 'active') - Number(b.kameti.status !== 'active'))[0],
    }
  }, [details, uid, now, me])
}

export interface Person {
  id: string
  name: string
  picture?: string
  state: SeatState
  tag?: string
}

export const nameIn = ({ kameti, users }: KametiDetail, id: string, uid: string): string => (id === uid ? 'You' : (kameti.memberNames?.[id] ?? users[id]?.displayName ?? 'Member'))

export const pictureIn = ({ kameti, users }: KametiDetail, id: string): string | undefined => {
  const name = kameti.memberPictures?.[id] ?? users[id]?.picture
  return name ? AVATARS[name as PictureName] : undefined
}

const turnsOf = (detail: KametiDetail, now: Date): TurnSummary[] => (detail.kameti.status === 'processing' ? [] : getTurnTimeline(detail.kameti, now))

/** Whole days since a turn started, in Pakistan. */
const daysSince = (iso: string, now: Date) => -getCountdown(iso, now).totalDays

/** "Due" on the first day, then "3 days late": one label for everyone unpaid in a turn. */
export const dueLabel = (turnStart: string, now: Date): string => {
  const late = daysSince(turnStart, now)
  return late <= 0 ? 'Due' : `${late} ${late === 1 ? 'day' : 'days'} late`
}

export const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`

/** One person's place: who they are and how they stand this turn. */
export function personIn(detail: KametiDetail, id: string, uid: string, now: Date): Person {
  const period = currentPeriodOf(detail.periods, now)
  const current = turnsOf(detail, now).find((turn) => turn.state === 'current')
  const holder = current?.userId === id
  const status = period?.payments[id as UserId]?.status
  const name = nameIn(detail, id, uid)
  return {
    id,
    name,
    picture: pictureIn(detail, id),
    state: holder ? 'turn' : !period || !status ? 'member' : status === 'paid' ? 'paid' : daysSince(period.startDate, now) > 0 ? 'late' : 'due',
    tag: holder ? (id === uid ? 'Your turn' : `${name}’s turn`) : id === uid ? 'You' : undefined,
  }
}

/** Everyone but `front`, in turn order, starting with whoever comes after them. */
export function circleOf(detail: KametiDetail, front: string, uid: string, now: Date): Person[] {
  const { kameti } = detail
  const order = kameti.status === 'processing' || !kameti.memberOrder.length ? kameti.memberIds : kameti.memberOrder
  const at = order.indexOf(front as UserId)
  const others = at < 0 ? order : [...order.slice(at + 1), ...order.slice(0, at)]
  const open = kameti.status === 'processing' ? Math.max(0, kameti.memberCap - order.length) : 0
  return [...others.map((id) => personIn(detail, id, uid, now)), ...Array.from({ length: open }, (_, index): Person => ({ id: `open-${index}`, name: 'Open seat', state: 'open' }))]
}

/** The words in the middle of the circle, and the line under the Kameti's name. */
export function headline(detail: KametiDetail, uid: string, now: Date): { big: string; small: string; line: string } {
  const { kameti } = detail
  const share = formatCurrency(kameti.amount)
  if (kameti.status === 'processing') return { big: `${kameti.memberIds.length}/${kameti.memberCap}`, small: 'joined', line: `${share} each` }
  const timeline = getTurnTimeline(kameti, now)
  const period = currentPeriodOf(detail.periods, now)
  const own = getOwnTurn(timeline, uid as UserId)
  // A turn already recorded keeps the price it was recorded at; one still to come takes today's.
  const potOf = (index: number) => formatCurrency(turnAmount(kameti, detail.periods.find((entry) => entry.periodIndex === index)) * kameti.memberOrder.length)
  if (own?.state === 'current') return { big: daysSince(own.startDate, now) === 0 ? 'Today' : 'Now', small: 'is your turn', line: `${potOf(own.periodIndex)} comes to you` }
  if (own?.state === 'upcoming') return { big: days(getCountdown(own.startDate, now).totalDays), small: 'until your turn', line: `${potOf(own.periodIndex)} on ${formatDayMonth(own.startDate)}` }
  if (!period) {
    const first = timeline[0]?.startDate
    return { big: first ? formatDayMonth(first) : 'Soon', small: 'first turn', line: `${share} each` }
  }
  const { paid, total } = paymentSummary(kameti, period, now)
  const holder = nameIn(detail, period.turnHolderUid, uid)
  return { big: `${paid}/${total}`, small: 'paid', line: `${holder} ${holder === 'You' ? 'get' : 'gets'} ${potOf(period.periodIndex)}` }
}

export interface Row {
  id: string
  to: string
  name: string
  subtitle: string
  ring: { text: string; share: number }
  badge?: { tone: BadgeTone; text: string }
}

export function managedRow(detail: KametiDetail, now: Date): Row {
  const { kameti, periods } = detail
  const base = { id: kameti.id, name: kameti.name }
  if (kameti.status === 'processing') {
    const { length } = kameti.memberIds
    return { ...base, to: `/kameti/${kameti.id}/members`, subtitle: `${length} of ${kameti.memberCap} joined`, ring: { text: `${length}/${kameti.memberCap}`, share: length / kameti.memberCap }, badge: { tone: 'pending', text: 'Waiting' } }
  }
  const to = `/kameti/${kameti.id}/manager`
  const period = currentPeriodOf(periods, now)
  if (!period) {
    const first = kameti.firstTurnDate
    return { ...base, to, subtitle: first ? `First turn ${formatDayMonth(first)}` : 'Starts soon', ring: { text: `0/${kameti.memberOrder.length}`, share: 0 }, badge: { tone: 'neutral', text: 'Soon' } }
  }
  const { paid, total } = paymentSummary(kameti, period, now)
  return {
    ...base,
    to,
    subtitle: `${paid} of ${total} paid`,
    ring: { text: `${paid}/${total}`, share: total ? paid / total : 0 },
    badge: paid < total ? { tone: 'pending', text: `${total - paid} due` } : { tone: 'paid', text: 'All paid' },
  }
}

export function contributorRow(detail: KametiDetail, uid: string, now: Date): Row {
  const { kameti, periods } = detail
  const base = { id: kameti.id, name: kameti.name, to: `/kameti/${kameti.id}/contributor` }
  if (kameti.status === 'processing') {
    const { length } = kameti.memberIds
    return { ...base, subtitle: kameti.firstTurnDate ? 'Already running' : 'Starts soon', ring: { text: `${length}/${kameti.memberCap}`, share: length / kameti.memberCap }, badge: { tone: 'neutral', text: 'Waiting' } }
  }
  const timeline = getTurnTimeline(kameti, now)
  const turn = getOwnTurn(timeline, uid as UserId)
  const until = turn ? getCountdown(turn.startDate, now).totalDays : 0
  const [subtitle, text] = !turn
    ? ['Not in the turn list', '–']
    : turn.state === 'current'
      ? ['Your turn now', 'Now']
      : turn.state === 'passed'
        ? ['Turn passed', '✓']
        : [`Your turn in ${days(until)}`, `${until} d`]
  const share = timeline.length ? timeline.filter((entry) => entry.state === 'passed').length / timeline.length : 0
  const period = currentPeriodOf(periods, now)
  const status = period?.payments[uid as UserId]?.status
  const badge: Row['badge'] = !period || !status ? undefined : status === 'paid' ? { tone: 'paid', text: 'Paid' } : { tone: 'pending', text: dueLabel(period.startDate, now) }
  return { ...base, subtitle, ring: { text, share }, badge }
}

export const longDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: APP_TIMEZONE })

/** The line under a person's name; nothing while the Kameti has no turn order. */
export function turnLine(detail: KametiDetail, id: string, now: Date): string | undefined {
  const turn = turnsOf(detail, now).find((entry) => entry.userId === id)
  if (!turn) return detail.kameti.managerId === id ? 'Organiser' : undefined
  if (turn.state === 'current') return 'Gets the money now'
  return `Turn: ${longDay.format(new Date(turn.startDate))}${turn.state === 'passed' ? ', done' : ''}`
}

/** All turns: one row per person, in order. */
export function turnRows(detail: KametiDetail, uid: string, now: Date) {
  return turnsOf(detail, now).map((turn) => ({
    ...personIn(detail, turn.userId, uid, now),
    badge: (turn.state === 'current'
      ? { tone: 'pending', text: 'Gets it now' }
      : { tone: turn.userId === uid ? 'paid' : 'neutral', text: `${formatDayMonth(turn.startDate)}${turn.state === 'passed' ? ', done' : ''}` }) satisfies { tone: BadgeTone; text: string },
  }))
}

/** "Also with you in …": the other Kametis on this phone that this person runs or is in. */
export const sharedWith = (details: KametiDetail[], currentId: string, id: string): string[] =>
  details.filter(({ kameti }) => kameti.id !== currentId && !kameti.deleted && (kameti.managerId === id || kameti.memberIds.includes(id as UserId))).map(({ kameti }) => kameti.name)
