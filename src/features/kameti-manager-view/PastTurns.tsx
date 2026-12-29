// A Kameti already running: who had paid each past month (Figma A6) and this one (A7).
import { Roll } from '../../components/ui/Roll'
import { ChevronRight } from 'lucide-react'
import { Badge } from '../../components'
import { personIn } from '../dashboard/homeModel'
import { turnLabel } from '../kameti-shared/useKameti'
import { PersonRow } from './people'
import type { KametiDetail } from '../../core/repository/kametiRepository'
import type { TurnSummary } from '../../core/engine/kametiEngine'
import type { UserId } from '../../types/common'

/** One row for each past turn: how many paid, and whose turn it was. */
export function PastMonths({ detail, turns, paidCount, nameOf, onOpen }: {
  detail: KametiDetail
  turns: TurnSummary[]
  paidCount: (turn: TurnSummary) => number
  nameOf: (uid: UserId) => string
  onOpen: (turn: TurnSummary) => void
}) {
  const total = detail.kameti.memberIds.length
  return (
    <ul>
      {/* Newest first, as in History. */}
      {[...turns].reverse().map((turn) => {
        const holder = nameOf(turn.userId)
        return (
          <li key={turn.periodIndex} data-row className="border-b border-border-subtle last:border-b-0">
            <button type="button" onClick={() => onOpen(turn)} className="flex min-h-16 w-full items-center gap-3 py-2 text-left">
              <span className="tnum flex size-12 shrink-0 items-center justify-center rounded-full border-3 border-primary text-sm font-bold">
                <Roll id={`past:${detail.kameti.id}:${turn.periodIndex}`}>{`${paidCount(turn)}/${total}`}</Roll>
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-base font-bold">{turnLabel(detail.kameti, turn.startDate)}</span>
                <span className="text-base text-ink-muted wrap-anywhere">{holder === 'You' ? 'Your turn' : `${holder}’s turn`}</span>
              </span>
              <ChevronRight aria-hidden className="size-6 shrink-0 text-primary" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Everyone in one turn, each Paid or Not yet. */
export function MonthPeople({ detail, uid, now, isPaid, onToggle }: {
  detail: KametiDetail
  uid: string
  now: Date
  isPaid: (member: UserId) => boolean
  onToggle: (member: UserId) => void
}) {
  return (
    <ul>
      {detail.kameti.memberIds.map((member) => {
        const who = personIn(detail, member, uid, now)
        const paid = isPaid(member)
        return (
          <PersonRow key={member} state={paid ? 'paid' : 'member'} picture={who.picture} name={who.name}>
            <button type="button" aria-pressed={paid} aria-label={`${who.name} paid`} onClick={() => onToggle(member)} className="touch-target flex items-center rounded-full">
              <Badge tone={paid ? 'paid' : 'neutral'}>{paid ? 'Paid' : 'Not yet'}</Badge>
            </button>
          </PersonRow>
        )
      })}
    </ul>
  )
}
