// The frame round the organiser's screens: circle and sheet on a phone, the same side by side on a computer.
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CloudOff, Plus, UserPlus } from 'lucide-react'
import { ButtonLink } from '../../components'
import { Circle } from '../../components/circle/Circle'
import { Roll } from '../../components/ui/Roll'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { Seat } from '../../components/circle/Seat'
import { CornerCircle } from '../../components/circle/states'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { cn } from '../../utils/cn'
import { useShell, type useKameti } from '../kameti-shared/useKameti'
import { circleOf, personIn, useDashboard } from '../dashboard/homeModel'
import { OPEN_FRONT, frontOf, turnWords } from './managerModel'
import type { KametiDetail } from '../../core/repository/kametiRepository'

export type KametiData = ReturnType<typeof useKameti>
export type Tab = 'payments' | 'members' | 'history' | 'edit'

const TABS: [Tab, string][] = [['payments', 'Payments'], ['members', 'Members'], ['history', 'History'], ['edit', 'Edit']]

/** The round seat on the sheet's edge, with a name under it. Tapping it opens that person. */
export function SheetSeat({ detail, id, data }: { detail: KametiDetail; id: string; data: KametiData }) {
  const [, setParams] = useSearchParams()
  const who = personIn(detail, id, data.uid!, data.now)
  return (
    <button type="button" onClick={() => setParams({ person: id })} aria-label={who.name} className="flex flex-col items-center rounded-full text-ink">
      <Seat face={id} state={who.state} size={60} picture={who.picture} name={who.name} />
      <span data-morph={`person:${id}`} className="text-sm font-bold">{who.name}</span>
    </button>
  )
}

/** "Saved offline" or "Not synced"; nothing while all is well. */
export function SyncNote() {
  const { online, pendingCount, failedCount } = useShell()
  // Most saves are sent at once. Saying so would only nudge the sheet up and down.
  const sending = online && pendingCount > 0
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!sending) return
    const timer = setTimeout(() => setSlow(true), 1000)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [sending])
  if (!failedCount && online && !slow) return null
  return (
    <p role="status" className={cn('flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-base font-semibold', failedCount ? 'bg-danger-light text-danger-dark' : 'bg-ink text-white')}>
      <CloudOff className="size-5 shrink-0" />
      {failedCount ? 'Not synced' : online ? 'Saving…' : 'Saved offline. We’ll send it later.'}
    </p>
  )
}

/** The names last shown, per person: they stay while the list is read again, instead of popping back in. */
const pillsSeen = new Map<string, KametiDetail['kameti'][]>()

/** Computer only: back, one pill for each open Kameti, and the Archive. */
function Pills({ current, back }: { current: string; back: string }) {
  const { pathname } = useLocation()
  const { managed = [], contributing = [] } = useDashboard()
  if (managed.length || contributing.length) pillsSeen.set(current, [...managed, ...contributing].map(({ kameti }) => kameti))
  const pill = 'touch-target relative inline-flex max-w-52 shrink-0 items-center rounded-full border border-mint-border/60 px-4 text-base font-semibold transition-colors duration-[400ms]'
  return (
    <nav aria-label="Your Kametis" className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 overflow-x-auto px-4 pt-5 pb-2 [scrollbar-width:none]">
      <Link to={back} aria-label="Back" className="touch-target flex shrink-0 items-center justify-center rounded-full">
        <ArrowLeft className="size-6" />
      </Link>
      {pillsSeen.get(current)?.map((kameti) => (
        <Link
          key={kameti.id}
          to={`/kameti/${kameti.id}/${kameti.managerId === current ? 'manager' : 'contributor'}`}
          aria-current={pathname.includes(`/${kameti.id}/`) ? 'page' : undefined}
          className={cn(pill, 'aria-[current=page]:text-ink')}
        >
          {pathname.includes(`/${kameti.id}/`) && <span data-thumb="kametis" aria-hidden className="absolute inset-0 -z-10 rounded-[inherit] bg-card" />}
          <span className="truncate">{kameti.name}</span>
        </Link>
      ))}
      <Link to="/dashboard?archive=1" className={cn(pill, 'border-transparent')}>Archive</Link>
    </nav>
  )
}

export function KametiFrame({ data, tab, title, subtitle, back, actions, circle, socket, footer, children }: {
  data: KametiData
  /** The computer tab this screen is; screens without one have no tabs. */
  tab?: Tab
  title: string
  subtitle?: string
  back: string
  /** Top-right buttons (phones). */
  actions?: ReactNode
  /** Drawn instead of the small corner circle (phones) or the plain circle (computers). */
  circle?: ReactNode
  socket?: ReactNode
  /** The buttons at the bottom of the sheet. */
  footer?: ReactNode
  children: ReactNode
}) {
  const desktop = useIsDesktop()
  const detail = data.detail!
  const { kameti } = detail

  if (!desktop) {
    return (
      <CircleScreen
        scope={kameti.id}
        back={back}
        title={title}
        titleKey={title === kameti.name ? `kameti:${kameti.id}` : undefined}
        subtitle={subtitle}
        actions={actions}
        circle={circle ?? <CornerCircle />}
        socket={socket}
        circleClassName={circle ? undefined : 'min-h-36 flex-none overflow-clip pb-8'}
        footer={footer && <div data-flow className="flex w-full flex-col gap-2">{footer}</div>}
      >
        {children}
      </CircleScreen>
    )
  }

  const front = frontOf(detail, data.uid!, data.period)
  const words = turnWords(detail, data.period, data.uid!, data.now)
  const tabs = tab && kameti.status !== 'processing'
  return (
    <CircleScreen
      scope={kameti.id}
      top
      footerKey="nav"
      socket={socket ?? <SheetSeat detail={detail} id={front} data={data} />}
      circle={
        <>
          <Pills current={data.uid!} back={tabs ? '/dashboard' : back} />
          {circle ?? <BigCircle data={data} front={front} />}
        </>
      }
      footer={
        <>
          <ButtonLink to="/join" variant="secondary-outline" className="bg-primary-tint">
            <UserPlus className="size-5" /> Join
          </ButtonLink>
          <ButtonLink to="/kameti/create">
            <Plus className="size-5" /> New
          </ButtonLink>
        </>
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 data-morph={!tabs && title === kameti.name ? `kameti:${kameti.id}` : undefined} className="text-2xl font-extrabold wrap-anywhere">
            {tabs && <span className="sr-only">{kameti.name}: </span>}
            {tabs ? words.title : title}
          </h1>
          <p className="text-base text-ink-muted">{tabs ? words.place : subtitle}</p>
        </div>
        {actions && <div className="flex">{actions}</div>}
      </div>
      {tabs && (
        <nav aria-label="Kameti sections" className="isolate flex rounded-2xl bg-mint-subtle p-1">
          {TABS.map(([path, label]) => (
            <Link
              key={path}
              to={`/kameti/${kameti.id}/${path}`}
              aria-current={path === tab ? 'page' : undefined}
              className="touch-target relative flex flex-auto items-center justify-center rounded-xl px-2 text-base font-semibold text-ink-muted transition-colors duration-[400ms] aria-[current=page]:text-ink"
            >
              {path === tab && <span data-thumb="tabs" aria-hidden className="absolute inset-0 -z-10 rounded-[inherit] bg-card" />}
              {label}
            </Link>
          ))}
        </nav>
      )}
      {children}
      {footer && <div data-flow data-morph="action" className="sticky -bottom-6 mt-auto flex flex-col gap-2 bg-card py-2">{footer}</div>}
    </CircleScreen>
  )
}

/** The whole circle of a Kameti, the turn's count in the middle. */
export function BigCircle({ data, front, onMore, middle }: { data: KametiData; front: string; onMore?: () => void; middle?: { big: string; small: string } }) {
  const desktop = useIsDesktop()
  const [, setParams] = useSearchParams()
  const detail = data.detail!
  const words = middle ?? turnWords(detail, data.period, data.uid!, data.now)
  // With an open seat on the sheet's edge, that seat is not drawn twice.
  const seats = front === OPEN_FRONT ? circleOf(detail, front, data.uid!, data.now).slice(0, -1) : circleOf(detail, front, data.uid!, data.now)
  return (
    <Circle wide={desktop} seats={seats} onPick={(person) => setParams({ person })} onMore={onMore}>
      <p data-morph={`count:${detail.kameti.id}`} className="text-[min(2.25rem,12vw)] leading-tight font-extrabold lg:text-4xl"><Roll id={`kameti:${data.detail!.kameti.id}:big`}>{words.big}</Roll></p>
      <p className="text-[min(1rem,5.5vw)] leading-snug lg:text-base"><Roll id={`kameti:${data.detail!.kameti.id}:small`}>{words.small}</Roll></p>
    </Circle>
  )
}
