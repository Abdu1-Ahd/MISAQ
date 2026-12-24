import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, Plus, QrCode, Users } from 'lucide-react'
import { kametiRepository, type KametiDetail } from '../../core/repository/kametiRepository'
import { getCountdown, getOwnTurn, getTurnTimeline } from '../../core/engine/kametiEngine'
import { todayInPakistan } from '../../core/dates/dateUtils'
import { useAuthStore } from '../auth/authStore'
import { useNow } from '../../hooks/useNow'
import { Badge, ButtonLink, CalendarTile, HomeHeader, Screen, Skeleton } from '../../components'
import { periodRepository } from '../../core/repository/periodRepository'
import { currentPeriodOf, formatDayMonth, isFinished, paymentSummary } from '../kameti-shared/useKameti'
import { cn } from '../../utils/cn'
import type { UserId } from '../../types/common'

/** Live Home data, shared by mobile Home (S-03) and the desktop list pane (Figma D-01). */
export function useDashboard() {
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const now = useNow()
  const [details, setDetails] = useState<KametiDetail[] | null>(null)

  useEffect(() => {
    if (!uid) return
    const subscription = kametiRepository.observeDashboardDetails(uid).subscribe(setDetails)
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
    const managed = open.filter(({ kameti }) => kameti.managerId === uid)
    // Closest upcoming personal turn first (F-05).
    const contributing = open.filter(({ kameti }) => kameti.managerId !== uid).sort((a, b) => turnTime(a) - turnTime(b))
    return {
      uid,
      now,
      details,
      managed,
      contributing,
      empty: details !== null && open.length === 0,
      hasFinished: (details ?? []).some(({ kameti }) => isFinished(kameti, now)),
    }
  }, [details, uid, now])
}

export type DashboardData = ReturnType<typeof useDashboard>

/** S-03 Home: "I manage" / "I contribute" lists, Add Kameti FAB, empty and loading states (PRD F-04..F-06). */
export default function DashboardScreen() {
  const home = useDashboard()

  return (
    <Screen header={<HomeHeader showTabs={home.hasFinished} />} className="pb-36">
      <h1 className="sr-only">Home</h1>
      {home.empty ? (
        <EmptyHome className="flex-1 justify-center" />
      ) : (
        <HomeList home={home} />
      )}
      {!home.empty && home.details && (
        <JoinLink className="fixed right-[max(1rem,calc(50%-var(--app-col)/2+1rem))] bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-30" />
      )}
      {!home.empty && (
        <Link
          to="/kameti/create"
          className="fixed right-[max(1rem,calc(50%-var(--app-col)/2+1rem))] bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] z-30 inline-flex h-13 items-center gap-2 rounded-full bg-primary px-5 text-base font-semibold text-on-primary shadow-overlay active:scale-95"
        >
          <Plus className="size-5" /> Add Kameti
        </Link>
      )}
    </Screen>
  )
}

/** "No Kameti yet" with Create and Join (mobile empty Home; desktop D-03 wraps it in a card). */
export function EmptyHome({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-1 text-center', className)}>
      <h2 className="text-lg font-bold text-ink">No Kameti yet</h2>
      <p className="text-base text-ink-muted">Create one or join with a link.</p>
      <ButtonLink to="/kameti/create" className="mt-3">
        Create a Kameti
      </ButtonLink>
      <JoinLink className="mt-2" />
    </div>
  )
}

/** Skeleton while loading, then the "I manage" / "I contribute" sections. */
export function HomeList({ home: { details, managed, contributing, uid, now } }: { home: DashboardData }) {
  if (details === null) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading your Kametis">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    )
  }
  return (
    <>
      <ListSection title="I manage" count={managed.length}>
        {managed.map((detail) => (
          <ManagedCard key={detail.kameti.id} detail={detail} now={now} />
        ))}
      </ListSection>
      <ListSection title="I contribute" count={contributing.length}>
        {contributing.map((detail) => (
          <ContributorCard key={detail.kameti.id} detail={detail} uid={uid!} now={now} />
        ))}
      </ListSection>
    </>
  )
}

/** Entry to the scan-QR / enter-invite-code screen (/join). */
export function JoinLink({ className = 'self-start' }: { className?: string }) {
  return (
    <ButtonLink to="/join" variant="secondary-outline" className={className}>
      <QrCode className="size-5" /> Join Kameti
    </ButtonLink>
  )
}

/** Desktop stand-in for the mobile Add Kameti FAB, beside Join Kameti. */
export function AddKametiLink({ className }: { className?: string }) {
  return (
    <ButtonLink to="/kameti/create" className={className}>
      <Plus className="size-5" /> Add Kameti
    </ButtonLink>
  )
}

function ListSection({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (count === 0) return null
  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-xl font-bold text-ink">
        {title}
        <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary-tint text-xs font-bold text-primary">{count}</span>
      </h2>
      {children}
    </section>
  )
}

function KametiCard({ to, tile, name, subtitle, badge, chevron }: { to: string; tile: ReactNode; name: string; subtitle: string; badge?: ReactNode; chevron?: boolean }) {
  // Desktop: the card of the Kameti open in the detail pane (/kameti/<id>/...) is highlighted.
  const selected = useLocation().pathname.startsWith(to.slice(0, to.lastIndexOf('/') + 1))
  return (
    <Link
      to={to}
      aria-current={selected ? 'page' : undefined}
      className={cn('flex items-center gap-3 rounded-2xl p-3 active:opacity-80', selected ? 'border-2 border-primary bg-mint-subtle' : 'border border-border-subtle bg-card')}
    >
      {tile}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 wrap-anywhere text-base font-semibold text-ink">{name}</p>
        <p className="text-sm text-ink-muted">{subtitle}</p>
      </div>
      {badge}
      {chevron && <ChevronRight className="size-5 shrink-0 text-ink-muted" />}
    </Link>
  )
}

const WaitingTile = () => (
  <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-mint-border bg-mint-subtle text-primary">
    <Users className="size-5" />
  </span>
)

function ManagedCard({ detail: { kameti, periods }, now }: { detail: KametiDetail; now: Date }) {
  if (kameti.status === 'processing') {
    return (
      <KametiCard
        to={`/kameti/${kameti.id}/members`}
        tile={<WaitingTile />}
        name={kameti.name}
        subtitle={`${kameti.memberIds.length} of ${kameti.memberCap} joined`}
        badge={<Badge tone="pending">Waiting</Badge>}
        chevron
      />
    )
  }
  const period = currentPeriodOf(periods, now)
  const { paid, total } = paymentSummary(kameti, period, now)
  const due = total - paid
  // Before the first turn nothing is due yet.
  const badge = !period ? <Badge tone="neutral">Soon</Badge> : due > 0 ? <Badge tone="pending">{due} due</Badge> : <Badge tone="paid">All paid</Badge>
  const tileDate = period?.startDate ?? kameti.firstTurnDate
  return (
    <KametiCard
      to={`/kameti/${kameti.id}/manager`}
      tile={tileDate ? <CalendarTile date={tileDate} /> : <WaitingTile />}
      name={kameti.name}
      subtitle={period ? `${paid} of ${total} paid` : tileDate ? `First turn ${formatDayMonth(tileDate)}` : 'Starts soon'}
      badge={badge}
      chevron
    />
  )
}

function ContributorCard({ detail: { kameti, periods }, uid, now }: { detail: KametiDetail; uid: UserId; now: Date }) {
  if (kameti.status === 'processing') {
    return (
      <KametiCard
        to={`/kameti/${kameti.id}/contributor`}
        tile={<WaitingTile />}
        name={kameti.name}
        subtitle={`Starts soon · ${kameti.memberIds.length}/${kameti.memberCap}`}
        badge={<Badge tone="neutral">Waiting</Badge>}
      />
    )
  }
  const turn = getOwnTurn(getTurnTimeline(kameti, now), uid)
  const countdown = turn && getCountdown(turn.startDate, now)
  const subtitle = !turn || !countdown ? 'Not in the turn list' : turn.state === 'current' ? 'Your turn now' : turn.state === 'passed' ? 'Turn passed' : `Turn in ${countdown.totalDays} day${countdown.totalDays === 1 ? '' : 's'}`
  const status = currentPeriodOf(periods, now)?.payments[uid]?.status
  return (
    <KametiCard
      to={`/kameti/${kameti.id}/contributor`}
      tile={turn ? <CalendarTile date={turn.startDate} /> : <WaitingTile />}
      name={kameti.name}
      subtitle={subtitle}
      badge={status && <Badge tone={status}>{status === 'paid' ? 'Paid' : 'Pending'}</Badge>}
    />
  )
}
