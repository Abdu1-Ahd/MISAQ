import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { kametiRepository, type KametiDetail } from '../../core/repository/kametiRepository'
import { periodRepository } from '../../core/repository/periodRepository'
import { countPayments, getOwnTurn, getTurnTimeline, isComplete } from '../../core/engine/kametiEngine'
import { APP_TIMEZONE } from '../../core/config/constants'
import { useAuthStore } from '../auth/authStore'
import { useNow } from '../../hooks/useNow'
import type { Kameti, Period } from '../../types/kameti'
import type { KametiId, UserId } from '../../types/common'

/** Shell state handed down through <Outlet context> (AppShell owns the sync store). */
export interface ShellContext {
  online: boolean
  pendingCount: number
}

export function useShell(): ShellContext {
  return useOutletContext<ShellContext | undefined>() ?? { online: true, pendingCount: 0 }
}

const monthLong = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: APP_TIMEZONE })
// en-US short months are 3 letters ("Sep"); en-GB gives "Sept".
const monthShort = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: APP_TIMEZONE })
const day = new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: APP_TIMEZONE })

export const formatMonth = (iso: string) => monthLong.format(new Date(iso))
export const formatMonthShort = (iso: string) => monthShort.format(new Date(iso))
/** "15 Nov" */
export const formatDayMonth = (iso: string) => `${day.format(new Date(iso))} ${formatMonthShort(iso)}`

export const frequencyLabel = (kameti: Pick<Kameti, 'frequencyUnit' | 'frequencyValue'>) =>
  kameti.frequencyValue === 1 ? { days: 'Daily', weeks: 'Weekly', months: 'Monthly' }[kameti.frequencyUnit] : `Every ${kameti.frequencyValue} ${kameti.frequencyUnit}`

/** Completed on the server, or every turn has passed (members can't write the completed flag themselves). */
export const isFinished = (kameti: Kameti, now: Date) => kameti.status === 'completed' || (kameti.status === 'active' && isComplete(kameti, now))

export function currentPeriodOf(periods: Period[], now: Date): Period | undefined {
  const t = now.getTime()
  return periods.find((period) => Date.parse(period.startDate) <= t && t < Date.parse(period.endDate))
}

export function paymentSummary(kameti: Kameti, period: Period | undefined) {
  const { paid } = period ? countPayments(period.payments) : { paid: 0 }
  return { paid, total: kameti.memberOrder.length }
}

/** Live Kameti + periods + member names for one screen; also backfills started periods. */
export function useKameti(id: string | undefined) {
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const now = useNow()
  const [state, setState] = useState<{ loading: boolean; detail?: KametiDetail }>({ loading: true })

  useEffect(() => {
    if (!id) return
    const subscription = kametiRepository.observeDetail(id as KametiId).subscribe((detail) => setState({ loading: false, detail }))
    return () => subscription.unsubscribe()
  }, [id])

  const kameti = state.detail?.kameti
  // Re-check only when the Kameti changes or a new day starts — not every clock tick.
  const day = now.toDateString()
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
