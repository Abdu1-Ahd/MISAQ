import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'
import { circleLayout, type Slot } from './geometry'
import { Seat, type SeatState } from './Seat'

export interface CircleSeat {
  id: string
  state: SeatState
  name?: string
  picture?: string
  /** A pill under the bubble: a name, or "Bilal's turn". */
  tag?: string
}

const place = ({ x, y, opacity }: Slot) => ({ left: `${50 + x * 50}%`, top: `${50 + y * 50}%`, opacity })
const atPlace = 'absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center'

/**
 * The circle above the sheet: everyone except the person on the sheet's edge. It fills the
 * space it is given; set `--orbit-h` to limit its height on phones.
 */
export function Circle({ seats, wide, onPick, onMore, children, className }: {
  seats: CircleSeat[]
  wide: boolean
  onPick?: (id: string) => void
  onMore?: () => void
  /** The words or mark in the middle. */
  children?: ReactNode
  className?: string
}) {
  const { slots, more } = circleLayout(seats.length, wide)
  return (
    <div className={cn('absolute inset-x-[30px] bottom-[42px] h-[min(var(--orbit-h,270px),calc(100%-4rem))] lg:top-[15%] lg:right-0 lg:bottom-[5%] lg:left-24 lg:h-auto', className)}>
      <div aria-hidden className="pointer-events-none absolute -inset-x-[19%] -inset-y-[19%] rounded-[50%] border border-white/5" />
      <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[50%] border border-dashed border-mint-border/70 bg-radial from-white/12 to-transparent to-70%" />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
      {slots.map((slot, index) => {
        const seat = seats[index]!
        const body = <Seat state={seat.state} size={slot.size} picture={seat.picture} name={seat.name} className="shadow-[0_6px_8px_rgb(0_20_15/0.35)]" />
        return (
          <div key={seat.id} className={atPlace} style={place(slot)}>
            {onPick && seat.state !== 'open' ? (
              <button type="button" onClick={() => onPick(seat.id)} aria-label={seat.name} className="touch-target flex items-center justify-center rounded-full">
                {body}
              </button>
            ) : (
              body
            )}
            {seat.tag && (
              <span className={cn('-mt-1 rounded-full px-2 text-sm font-bold whitespace-nowrap', seat.state === 'turn' ? 'bg-turn text-on-turn' : 'bg-card text-ink')}>{seat.tag}</span>
            )}
          </div>
        )
      })}
      {more && (
        <button type="button" onClick={onMore} aria-label={`${more.count} more people`} className={cn(atPlace, 'touch-target justify-center rounded-full')} style={place(more)}>
          <span style={{ width: more.size, height: more.size }} className="flex items-center justify-center rounded-full bg-card text-sm font-bold text-primary">
            +{more.count}
          </span>
        </button>
      )}
    </div>
  )
}
