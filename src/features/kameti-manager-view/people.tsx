// Rows of people, and marking them paid, shared by the circle screen and the full list.
import { useRef, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Badge, useToast } from '../../components'
import { Seat } from '../../components/circle/Seat'
import { periodRepository } from '../../core/repository/periodRepository'
import { turnAmount, turnLabel } from '../kameti-shared/useKameti'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { nameIn, pictureIn } from '../dashboard/homeModel'
import { lateText, paymentList } from './managerModel'
import { reminderText } from './reminder'
import { WhatsAppIcon } from './WhatsAppIcon'
import { cn } from '../../utils/cn'
import type { KametiDetail } from '../../core/repository/kametiRepository'
import type { Period } from '../../types/kameti'
import type { PaymentStatus } from '../../types/payment'
import type { UserId } from '../../types/common'
import type { SeatState } from '../../components/circle/Seat'

/** A face, a name with a line under it, and something at the end. */
export function PersonRow({ face, state, picture, name, line, late, onOpen, children }: {
  face?: string
  state: SeatState
  picture?: string
  name: string
  line?: string
  late?: boolean
  onOpen?: () => void
  children?: ReactNode
}) {
  const body = (
    <>
      <Seat face={face} state={state} size={40} picture={picture} name={name} />
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span data-morph={face && `person:${face}`} className="text-base font-bold wrap-anywhere">{name}</span>
        {line && <span className={cn('tnum text-base', late ? 'text-danger-dark' : 'text-ink-muted')}>{line}</span>}
      </span>
    </>
  )
  return (
    <li data-row className="flex flex-wrap items-center gap-x-3 border-b border-border-subtle py-2 last:border-b-0">
      {onOpen ? (
        <button type="button" onClick={onOpen} className="flex min-h-12 min-w-0 flex-1 basis-40 items-center gap-3">
          {body}
        </button>
      ) : (
        <div className="flex min-h-12 min-w-0 flex-1 basis-40 items-center gap-3">{body}</div>
      )}
      {children}
    </li>
  )
}

/** Tap to mark Paid or Pending, always with Undo (task T2). */
function useMarkPaid(detail: KametiDetail, period: Period | undefined, uid: string) {
  const showToast = useToast()
  const { kameti } = detail
  const tappedAt = useRef(-Infinity)
  const set = async (member: UserId, status: PaymentStatus) => {
    if (period) await periodRepository.setPayment(kameti.id, period.id, member, status, kameti.version)
  }
  return async (member: UserId) => {
    // A paid row leaves and the next slides under the finger: a double tap must not mark that one too.
    if (performance.now() - tappedAt.current < 600) return
    tappedAt.current = performance.now()
    const previous: PaymentStatus = period?.payments[member]?.status ?? 'pending'
    const next: PaymentStatus = previous === 'paid' ? 'pending' : 'paid'
    const name = nameIn(detail, member, uid)
    try {
      await set(member, next)
      showToast({
        message: next === 'paid' ? `✓ ${name} paid` : `${name} marked Pending`,
        tone: 'info',
        action: { label: 'Undo', onClick: () => {
          tappedAt.current = -Infinity // after Undo, the next tap is meant
          void set(member, previous).catch(() => showToast({ message: 'Not undone. Try again.', tone: 'error' }))
        } },
      })
    } catch {
      showToast({ message: 'Not saved. Try again.', tone: 'error' })
    }
  }
}

/** People who still owe this turn, each with Got it, then (in the full list) those who paid. */
export function PaymentRows({ detail, period, uid, now, limit, withPaid, onOpen }: {
  detail: KametiDetail
  period: Period
  uid: string
  now: Date
  limit?: number
  withPaid?: boolean
  onOpen?: (member: string) => void
}) {
  const mark = useMarkPaid(detail, period, uid)
  const { due, done } = paymentList(detail, period, now)
  const late = lateText(period.startDate, now)
  const amount = formatCurrency(turnAmount(detail.kameti, period))
  const rows = [...due.slice(0, limit), ...(withPaid ? done : [])]
  if (!rows.length) return null
  return (
    <ul>
      {rows.map((member) => {
        const paid = done.includes(member)
        const name = nameIn(detail, member, uid)
        const overdue = !paid && late !== 'Due today'
        return (
          <PersonRow
            key={member}
            face={member}
            state={paid ? 'paid' : overdue ? 'late' : 'due'}
            picture={pictureIn(detail, member)}
            name={name}
            line={paid ? undefined : overdue ? late : `${amount} due`}
            late={overdue}
            onOpen={onOpen && (() => onOpen(member))}
          >
            {paid ? (
              <button key="paid" data-swap={`paid:${member}`} type="button" onClick={() => void mark(member)} aria-label={`${name}, paid. Tap to mark Pending`} className="touch-target flex items-center rounded-full">
                <Badge tone="paid">Paid</Badge>
              </button>
            ) : (
              <button key="due" data-swap={`paid:${member}`} type="button" onClick={() => void mark(member)} aria-label={`${name}, pending. Got it`} className="touch-target flex items-center gap-2 rounded-button border border-mint-border bg-mint-subtle px-4 text-base font-bold text-primary">
                <Check className="size-5" /> Got it
              </button>
            )}
          </PersonRow>
        )
      })}
    </ul>
  )
}

/** A ready WhatsApp message naming who still has to pay. Others read it, so the organiser is named, not "You". */
export function Remind({ detail, period, now }: { detail: KametiDetail; period: Period; now: Date }) {
  const { paid, total, due } = paymentList(detail, period, now)
  if (!due.length) return null
  const text = reminderText(turnLabel(detail.kameti, period.startDate), paid, total, due.map((member) => nameIn(detail, member, '')))
  return (
    <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="touch-target flex w-full items-center justify-center gap-2 rounded-button bg-primary text-base font-semibold text-on-primary">
      <WhatsAppIcon className="size-5" /> Remind
    </a>
  )
}
