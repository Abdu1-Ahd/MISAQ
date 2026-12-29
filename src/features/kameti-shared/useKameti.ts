import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { kametiRepository, type KametiDetail } from '../../core/repository/kametiRepository'
import { periodRepository } from '../../core/repository/periodRepository'
import { lastSeen } from '../../core/repository/lastSeen'
import { getOwnTurn, getTurnTimeline, isComplete, periodRoster } from '../../core/engine/kametiEngine'
import { APP_TIMEZONE } from '../../core/config/constants'
import { dayOfMonth, shortMonth, todayInPakistan } from '../../core/dates/dateUtils'
import { useAuthStore } from '../auth/authStore'
import { useNow } from '../../hooks/useNow'
import type { Kameti, Period } from '../../types/kameti'
import type { KametiId, UserId } from '../../types/common'

/** Shell state handed down through <Outlet context> (AppShell owns the sync store). */
export interface ShellContext {
  online: boolean
  pendingCount: number
  failedCount: number
}

export function useShell(): ShellContext {
  return useOutletContext<ShellContext | undefined>() ?? { online: true, pendingCount: 0, failedCount: 0 }
}

const monthLong = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: APP_TIMEZONE })

const year = new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: APP_TIMEZONE })
/** Adds the year unless it is this one: a long Kameti otherwise shows the same date twice. */
const withYear = (text: string, date: Date) => (year.format(date) === year.format(new Date()) ? text : `${text} ${year.format(date)}`)

export const formatMonth = (iso: string) => withYear(monthLong.format(new Date(iso)), new Date(iso))
/** "15 Nov", or "15 Nov 2027" outside this year. */
export const formatDayMonth = (iso: string) => withYear(`${dayOfMonth.format(new Date(iso))} ${shortMonth.format(new Date(iso))}`, new Date(iso))

export const frequencyLabel = (kameti: Pick<Kameti, 'frequencyUnit' | 'frequencyValue'>) =>
  kameti.frequencyValue === 1 ? { days: 'Daily', weeks: 'Weekly', months: 'Monthly' }[kameti.frequencyUnit] : `Every ${kameti.frequencyValue} ${kameti.frequencyUnit}`

/** Completed on the server, or every turn has passed (members can't write the completed flag themselves). */
export const isFinished = (kameti: Kameti, now: Date) => kameti.status === 'completed' || (kameti.status === 'active' && isComplete(kameti, now))

/** The running turn's record; once every turn has ended, the last one (so late payments can still be seen and marked). */
export function currentPeriodOf(periods: Period[], now: Date): Period | undefined {
  return periods.filter((period) => Date.parse(period.startDate) <= now.getTime()).at(-1)
}

export function paymentSummary(kameti: Kameti, period: Period | undefined, now: Date) {
  const roster = periodRoster(kameti.memberOrder, period, now)
  const paid = roster.filter((member) => period?.payments[member]?.status === 'paid').length
  return { paid, total: roster.length, roster }
}

/** A monthly turn is named by its month; shorter turns need the day, or every row reads the same. */
export const turnLabel = (kameti: Pick<Kameti, 'frequencyUnit'>, iso: string) => (kameti.frequencyUnit === 'months' ? formatMonth(iso) : formatDayMonth(iso))

/** What each member pays for a turn: the amount recorded with it, so a later edit does not re-price the past. */
export const turnAmount = (kameti: Pick<Kameti, 'amount'>, period: Period | undefined) => period?.amount ?? kameti.amount

/** Live Kameti + periods + member names for one screen; also backfills started periods. */
export function useKameti(id: string | undefined) {
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const now = useNow()
  const key = `kameti:${uid}:${id}`
  const [state, setState] = useState<{ loading: boolean; detail?: KametiDetail }>(() => {
    const detail = lastSeen.get(key) as KametiDetail | undefined
    return { loading: !detail, detail }
  })

  useEffect(() => {
    if (!id) return
    const subscription = kametiRepository.observeDetail(id as KametiId).subscribe((detail) => {
      lastSeen.set(key, detail)
      setState({ loading: false, detail })
    })
    return () => subscription.unsubscribe()
  }, [id, key])

  const kameti = state.detail?.kameti
  // Re-check only when the Kameti changes or a new day starts in Pakistan — not every clock tick.
  const day = todayInPakistan()
  useEffect(() => {
    // Only the manager creates periods (Rules); members receive them through the pull.
    if (kameti && kameti.managerId === uid) void periodRepository.ensurePeriods(kameti, new Date())
  }, [kameti, uid, day])

  return useMemo(() => {
    const detail = state.detail
    const nameOf = (member: string) => (member === uid ? 'You' : (detail?.kameti.memberNames?.[member] ?? detail?.users[member]?.displayName ?? 'Member'))
    const timeline = detail ? getTurnTimeline(detail.kameti, now) : []
    const period = detail ? currentPeriodOf(detail.periods, now) : undefined
    const isManager = !!detail && detail.kameti.managerId === uid
    const isMember = !!detail && (isManager || detail.kameti.memberIds.includes(uid as UserId))
    return {
      loading: state.loading,
      detail,
      uid,
      now,
      nameOf,
      timeline,
      period,
      ownTurn: uid ? getOwnTurn(timeline, uid) : undefined,
      currentTurn: timeline.find((turn) => turn.state === 'current'),
      isManager,
      isMember,
    }
  }, [state, uid, now])
}
