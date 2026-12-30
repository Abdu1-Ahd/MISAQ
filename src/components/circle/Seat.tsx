import { Check, Clock } from 'lucide-react'
import { cn } from '../../utils/cn'

/** Figma "Seat". Paid, due, late and turn carry a sign as well as a colour. */
export type SeatState = 'member' | 'paid' | 'due' | 'late' | 'turn' | 'me' | 'open' | 'you' | 'blank' | 'alert'

const rings: Record<SeatState, string> = {
  member: 'border-white/70 bg-card text-primary',
  paid: 'border-success bg-success-light text-success-dark',
  due: 'border-amber-accent bg-amber-light text-amber-dark',
  late: 'border-danger-dark bg-danger-light text-danger-dark',
  turn: 'border-turn bg-primary text-on-primary',
  me: 'border-turn bg-primary text-on-primary',
  open: 'border-dashed border-mint-border bg-primary text-mint-border',
  you: 'border-dashed border-primary bg-primary-tint text-primary',
  blank: 'border-mint-border bg-mint-border',
  alert: 'border-danger bg-card text-danger',
}

const marks: Partial<Record<SeatState, { className: string; icon: React.ReactNode }>> = {
  paid: { className: 'bg-success', icon: <Check strokeWidth={4} /> },
  due: { className: 'bg-amber-dark', icon: '!' },
  late: { className: 'bg-danger-dark', icon: '!' },
  turn: { className: 'bg-turn text-on-turn', icon: <Clock strokeWidth={3} /> },
}

const signs: Partial<Record<SeatState, string>> = { open: '+', alert: '!', you: 'You' }

export function Seat({ state, size, picture, name, className, face }: { state: SeatState; size: number; picture?: string; name?: string; className?: string; /** Who this is, so motion can follow them. */ face?: string }) {
  const mark = marks[state]
  const markSize = Math.max(size < 32 ? 10 : 16, Math.round(size * 0.32))
  return (
    <span
      aria-hidden
      data-face={face}
      style={{ width: size, height: size, fontSize: state === 'you' ? 14 : Math.max(11, Math.round(size * 0.375)) }}
      className={cn('relative flex shrink-0 items-center justify-center rounded-full font-semibold transition-colors duration-300', size < 44 ? 'border-2' : 'border-3', rings[state], className)}
    >
      {signs[state] ?? (picture ? <img src={picture} alt="" className="size-full rounded-full" /> : state === 'blank' ? null : Array.from(name?.trim() ?? '')[0]?.toUpperCase())}
      {mark && (
        <span
          key={state}
          data-pop
          style={{ width: markSize, height: markSize, fontSize: markSize * 0.7 }}
          className={cn('absolute -top-1 -right-1 flex items-center justify-center rounded-full border-[1.5px] border-white leading-none font-extrabold text-white [&>svg]:size-[70%]', mark.className)}
        >
          {mark.icon}
        </span>
      )}
    </span>
  )
}
