import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Phone } from 'lucide-react'
import { Circle } from '../../components/circle/Circle'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { Seat } from '../../components/circle/Seat'
import { Roll } from '../../components/ui/Roll'
import { contactRepository } from '../../core/repository/contactRepository'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { cn } from '../../utils/cn'
import { toLocalMobile } from '../../utils/phone'
import { isFinished } from '../kameti-shared/useKameti'
import { circleOf, headline, personIn, sharedWith, turnLine } from './homeModel'
import type { KametiDetail } from '../../core/repository/kametiRepository'
import type { Contact } from '../../core/db/database'

const tones = { turn: 'bg-amber-light text-amber-dark', due: 'bg-amber-light text-amber-dark', late: 'bg-danger-light text-danger-dark', paid: 'bg-success-light text-success-dark' }

/** One person brought to the front: their turn, their number and what else you share. */
export function PersonSheet({ detail, person, details, uid, now, back = '/dashboard', words: given, status, onMore, children }: {
  detail: KametiDetail
  person: string
  details: KametiDetail[]
  uid: string
  now: Date
  back?: string
  /** The middle of the circle, when the screen counts something other than my own turn. */
  words?: { big: string; small: string }
  /** Replaces the turn line with how they stand this turn. */
  status?: { text: string; tone: 'turn' | 'paid' | 'due' | 'late' }
  /** "+N"; without it, the Kameti's All turns list. */
  onMore?: () => void
  /** The organiser's buttons. */
  children?: ReactNode
}) {
  const desktop = useIsDesktop()
  const navigate = useNavigate()
  const [, setParams] = useSearchParams()
  const { kameti } = detail
  const [contacts, setContacts] = useState<Contact[]>([])
  useEffect(() => {
    const subscription = contactRepository.observe(kameti.id).subscribe(setContacts)
    void contactRepository.refresh(kameti.id)
    return () => subscription.unsubscribe()
  }, [kameti.id])

  const who = personIn(detail, person, uid, now)
  const words = given ?? headline(detail, uid, now)
  const turn = status?.text ?? turnLine(detail, person, now)
  const tone = status?.tone ?? (turn === 'Gets the money now' ? 'turn' : undefined)
  const phone = person === uid ? undefined : contacts.find((contact) => contact.uid === person)?.phone
  // Finished ones are history, not something shared now.
  const shared = person === uid ? [] : sharedWith(details.filter((other) => !isFinished(other.kameti, now)), kameti.id, person)

  // Replaced, not added: Back goes Home however many people were looked at.
  const look = (id: string) => setParams({ kameti: kameti.id, person: id }, { replace: true })
  const more = onMore ?? (() => navigate(`/kameti/${kameti.id}/turns`, { state: { from: '/dashboard' } }))
  const order = kameti.status === 'processing' || !kameti.memberOrder.length ? kameti.memberIds : kameti.memberOrder
  const step = (by: 1 | -1) => {
    const at = order.findIndex((id) => id === person)
    const next = order[at < 0 ? 0 : (at + by + order.length) % order.length]
    if (next) look(next)
  }
  const from = useRef<number | null>(null)
  useEffect(() => {
    const arrows = (event: KeyboardEvent) => {
      // Alt and an arrow is the browser's Back; an open question must keep asking about the same person.
      if (event.altKey || document.querySelector('dialog[open]')) return
      if (event.key === 'ArrowLeft') step(-1)
      if (event.key === 'ArrowRight') step(1)
    }
    window.addEventListener('keydown', arrows)
    return () => window.removeEventListener('keydown', arrows)
  })

  return (
    <CircleScreen
      scope={kameti.id}
      back={back}
      title={kameti.name}
      titleKey={`kameti:${kameti.id}`}
      socket={<Seat face={person} state={who.state === 'member' ? 'member' : who.state} size={72} picture={who.picture} name={who.name} />}
      circle={
        // A swipe turns the circle, as the arrow keys do; every face is also a button.
        <div
          data-testid="turning-circle"
          className="flex flex-1 touch-pan-y flex-col lg:absolute lg:inset-0"
          onPointerDown={(event) => (from.current = event.clientX)}
          onPointerUp={(event) => {
            const moved = from.current === null ? 0 : event.clientX - from.current
            from.current = null
            if (Math.abs(moved) > 40) step(moved < 0 ? 1 : -1)
          }}
        >
          <Circle wide={desktop} seats={circleOf(detail, person, uid, now)} onPick={look} onMore={more}>
            <p data-morph={`count:${detail.kameti.id}`} className="text-[min(2.25rem,12vw)] leading-tight font-extrabold lg:text-4xl"><Roll id={`person:${detail.kameti.id}:big`}>{words.big}</Roll></p>
            <p className="text-[min(1rem,5.5vw)] leading-snug lg:text-base"><Roll id={`person:${detail.kameti.id}:small`}>{words.small}</Roll></p>
          </Circle>
        </div>
      }
    >
      <div data-flow aria-live="polite" className="flex flex-col gap-3 text-center">
        <h2 data-morph={`person:${person}`} className="line-clamp-2 text-2xl font-extrabold wrap-anywhere">{who.name}</h2>
        {turn && <p className={cn('transition-colors duration-300 flex min-h-13 items-center justify-center rounded-2xl px-3 text-base font-bold', tone ? tones[tone] : 'bg-mint-subtle')}>{turn}</p>}
        {phone && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle px-3 py-2">
            <span className="tnum text-lg font-bold">{toLocalMobile(phone).replace(/^(\d{4})/, '$1 ')}</span>
            <a href={`tel:${phone}`} aria-label={`Call ${who.name}`} className="touch-target inline-flex items-center gap-2 rounded-button bg-primary px-5 text-base font-semibold text-on-primary">
              <Phone className="size-5" /> Call
            </a>
          </div>
        )}
        {shared.length > 0 && <p className="text-base text-ink-muted">Also with you in {shared.join(', ')}</p>}
        {children}
      </div>
    </CircleScreen>
  )
}
