import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronDown, Plus, ScanLine, UserPlus } from 'lucide-react'
import mark from '../../assets/app-icon.webp'
import { ButtonLink, LoadingState } from '../../components'
import { Circle } from '../../components/circle/Circle'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { Seat } from '../../components/circle/Seat'
import { Roll } from '../../components/ui/Roll'
import { useAwaitingServer } from '../../core/repository/serverAnswer'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { usePull } from '../../hooks/usePull'
import { cn } from '../../utils/cn'
import { KametiRow } from './KametiRow'
import { PersonSheet } from './PersonSheet'
import { circleOf, contributorRow, headline, managedRow, personIn, useDashboard } from './homeModel'
import type { KametiDetail } from '../../core/repository/kametiRepository'

type Home = ReturnType<typeof useDashboard>

/** Home (Figma N1, N2) and, with ?kameti=&person=, the person view (R1-R6). */
export default function HomeScreen() {
  const home = useDashboard()
  const [params] = useSearchParams()
  const awaiting = useAwaitingServer()
  const online = useOnlineStatus()
  // Nothing on this phone and no word from the server yet is not "you have no Kameti".
  if (!home.details || (awaiting && online && !home.details.length)) return <LoadingState />

  const person = params.get('person')
  const picked = person ? home.details.find(({ kameti }) => kameti.id === params.get('kameti')) : undefined
  if (person && picked && (picked.kameti.managerId === person || picked.kameti.memberIds.some((id) => id === person))) {
    return <PersonSheet detail={picked} person={person} details={home.details} uid={home.uid!} now={home.now} />
  }
  return home.featured ? <Circles home={home} featured={home.featured} /> : <Welcome home={home} />
}

function Actions() {
  return (
    <>
      <ButtonLink to="/join" variant="secondary-outline" className="flex-1 bg-primary-tint lg:flex-none">
        <UserPlus className="size-5" /> Join
      </ButtonLink>
      <ButtonLink to="/kameti/create" className="flex-1 lg:flex-none">
        <Plus className="size-5" /> New
      </ButtonLink>
    </>
  )
}

function Circles({ home, featured }: { home: Home; featured: KametiDetail }) {
  const desktop = useIsDesktop()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  // The archive is at the end of the whole list, so asking for it opens both.
  const [listOpen, setListOpen] = useState(params.get('archive') === '1')
  const open = listOpen && !desktop
  const uid = home.uid!
  const { kameti } = featured
  const words = headline(featured, uid, home.now)
  const others = circleOf(featured, uid, uid, home.now)
  const me = personIn(featured, uid, uid, home.now)
  const look = (id: string) => setParams({ kameti: kameti.id, person: id })

  return (
    <CircleScreen
      scope={kameti.id}
      view={open ? 'list' : undefined}
      circleClassName={open ? 'h-50 flex-none' : undefined}
      footer={<Actions />}
      socket={
        open ? undefined : (
          <Link to="/profile" aria-label="Profile" className="flex flex-col items-center rounded-full text-ink">
            <Seat face={uid} state={me.state === 'turn' ? 'me' : 'member'} size={60} picture={me.picture} name={me.name} />
            <span className="text-sm font-bold">You</span>
          </Link>
        )
      }
      circle={
        open ? (
          <>
            <div className="relative z-10 mt-auto mb-auto w-1/2 px-4">
              <p data-morph={`count:${kameti.id}`} className="text-[min(2.25rem,12vw)] leading-tight font-extrabold lg:text-4xl"><Roll id={`home:${kameti.id}:big`}>{words.big}</Roll></p>
              <p className="text-[min(1rem,5.5vw)] leading-snug lg:text-base"><Roll id={`home:${kameti.id}:small`}>{words.small}</Roll></p>
              <p className="text-base text-on-primary-soft">{kameti.name}</p>
            </div>
            <Circle mini wide={false} seats={others} front={me} />
          </>
        ) : (
          <Circle wide={desktop} seats={others} onPick={look} onMore={() => navigate(`/kameti/${kameti.id}/turns`, { state: { from: '/dashboard' } })}>
            <p data-morph={`count:${kameti.id}`} className="text-[min(2.25rem,12vw)] leading-tight font-extrabold lg:text-4xl"><Roll id={`home:${kameti.id}:big`}>{words.big}</Roll></p>
            <p className="text-[min(1rem,5.5vw)] leading-snug lg:text-base"><Roll id={`home:${kameti.id}:small`}>{words.small}</Roll></p>
          </Circle>
        )
      }
    >
      <h1 className="sr-only">Home</h1>
      <Handle open={open} onChange={setListOpen} />
      {!open && (
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <h2 data-morph={`kameti:${kameti.id}`} className="line-clamp-2 text-xl font-extrabold wrap-anywhere">{kameti.name}</h2>
          <p className="text-base text-ink-muted"><Roll>{words.line}</Roll></p>
        </div>
      )}
      <Lists home={home} />
    </CircleScreen>
  )
}

/** Tap, or pull up and down, to swap between the circle and the whole list. */
function Handle({ open, onChange }: { open: boolean; onChange: (open: boolean) => void }) {
  const { endedPull, handlers } = usePull(
    (handle) => handle.closest<HTMLElement>('[data-sheet]'),
    (dy) => {
      // Freely the way it can go, stiffly the other.
      const can = open ? dy > 0 : dy < 0
      return Math.sign(dy) * Math.min(can ? 90 : 20, Math.abs(dy) * (can ? 0.5 : 0.2))
    },
    (dy) => {
      if (Math.abs(dy) <= 30 || dy < 0 === open) return false
      onChange(dy < 0)
      return true
    },
  )
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={open ? 'Show the circle' : 'Show the whole list'}
      {...handlers}
      // A pull also ends in a click; that one must not undo it.
      onClick={() => endedPull() || onChange(!open)}
      className="-mt-5 -mb-3 flex h-12 w-full shrink-0 touch-none items-center justify-center lg:hidden"
    >
      <span className="h-1.5 w-12 rounded-full bg-border-cool" />
    </button>
  )
}

function Lists({ home: { managed, contributing, finished, uid, now } }: { home: Home }) {
  const [params, setParams] = useSearchParams()
  const archive = params.get('archive') === '1'
  return (
    <>
      {managed.length > 0 && (
        <Section title="I manage">
          {managed.map((detail) => (
            <KametiRow key={detail.kameti.id} row={managedRow(detail, now)} chevron />
          ))}
        </Section>
      )}
      {contributing.length > 0 && (
        <Section title="I contribute">
          {contributing.map((detail) => (
            <KametiRow key={detail.kameti.id} row={contributorRow(detail, uid!, now)} />
          ))}
        </Section>
      )}
      {finished.length > 0 && (
        <section>
          <button type="button" aria-expanded={archive} onClick={() => setParams(archive ? {} : { archive: '1' }, { replace: true })} className="flex min-h-13 w-full items-center justify-between rounded-2xl bg-mint-subtle px-3 text-base font-bold">
            <Roll id="home:archive">{`Archive (${finished.length})`}</Roll><ChevronDown className={cn('size-5 text-primary transition-transform duration-300', archive && 'rotate-180')} />
          </button>
          {archive && (
            <ul>
              {finished.map(({ kameti }) => (
                <KametiRow
                  key={kameti.id}
                  row={{
                    id: kameti.id,
                    to: `/kameti/${kameti.id}/${kameti.managerId === uid ? 'manager' : 'contributor'}`,
                    name: kameti.name,
                    subtitle: 'Finished',
                    ring: { text: `${kameti.memberOrder.length}/${kameti.memberOrder.length}`, share: 1 },
                  }}
                  action={
                    kameti.managerId === uid && (
                      <Link to={`/kameti/create?from=${kameti.id}`} aria-label={`Start ${kameti.name} again`} className="touch-target flex shrink-0 items-center rounded-full bg-primary-tint px-3 text-sm font-bold text-primary">
                        Start again
                      </Link>
                    )
                  }
                />
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section data-flow>
      <h2 className="text-lg font-extrabold">{title}</h2>
      <ul>{children}</ul>
    </section>
  )
}

/** N2: nothing open yet. */
function Welcome({ home }: { home: Home }) {
  const desktop = useIsDesktop()
  // Only reached while waiting if offline: whatever is saved online is not here yet.
  const awaiting = useAwaitingServer()
  const name =home.name?.split(' ')[0]
  const seats = Array.from({ length: 7 }, (_, index) => ({ id: `open-${index}`, state: 'open' as const }))
  const words = (
    <div className="text-center">
      <h1 className="text-2xl font-extrabold">Welcome{name && `, ${name}`}</h1>
      <p className={cn('text-base', desktop ? 'text-ink-muted' : 'text-on-primary-soft')}>{awaiting ? 'You’re offline. Saved Kametis show when you’re back online.' : 'Your circle starts here'}</p>
    </div>
  )
  return (
    <CircleScreen
      circleClassName="min-h-96"
      socket={
        <Link to="/profile" aria-label="Profile" className="flex flex-col items-center rounded-full text-ink">
          <Seat state="member" size={60} picture={home.picture} name={name} />
          <span className="text-sm font-bold">You</span>
        </Link>
      }
      circle={
        <>
          {!desktop && <div className="relative z-10 px-4 pt-10">{words}</div>}
          <Circle wide={desktop} seats={seats}>
            <img data-morph="mark" src={mark} alt="" className="size-16 rounded-2xl border-[1.5px] border-mint-border" />
          </Circle>
        </>
      }
    >
      {desktop && words}
      <Link to="/kameti/create" className="flex min-h-16 items-center gap-3 rounded-2xl bg-primary px-4 text-on-primary">
        <span className="flex size-10 items-center justify-center rounded-full bg-card text-primary">
          <Plus className="size-5" />
        </span>
        <span className="flex flex-col text-base">
          <span className="font-bold">Add a Kameti</span>
          New or already running
        </span>
      </Link>
      <Link to="/join" className="flex min-h-16 items-center gap-3 rounded-2xl bg-primary-tint px-4">
        <span className="flex size-10 items-center justify-center rounded-full bg-card text-primary">
          <ScanLine className="size-5" />
        </span>
        <span className="flex flex-col text-base">
          <span className="font-bold">Join with an invite</span>
          Scan or type a code
        </span>
      </Link>
      <p className="text-center text-base text-ink-muted">Money stays with you. We keep the record.</p>
      {home.finished.length > 0 && <Lists home={home} />}
    </CircleScreen>
  )
}
