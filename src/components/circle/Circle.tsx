import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'
import { Roll } from '../ui/Roll'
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
export function Circle({ seats, wide, mini, front, onPick, onMore, children, className }: {
  seats: CircleSeat[]
  wide: boolean
  /** A small copy for the top corner: no names, nothing to tap. */
  mini?: boolean
  /** Drawn in the front place, where there is no sheet edge to hold that person. */
  front?: CircleSeat
  onPick?: (id: string) => void
  onMore?: () => void
  /** The words or mark in the middle. */
  children?: ReactNode
  className?: string
}) {
  const { slots, more } = circleLayout(seats.length, wide)
  const scale = mini ? 0.55 : 1
  // With "+N", the places after it show the last people, so those just before the front stay in sight.
  const seatAt = (index: number) => seats[more && index >= more.at ? seats.length - (slots.length - index) : index]!
  const orbit = (
    <div data-orbit className={cn('absolute', mini ? 'top-8 right-6 bottom-6 w-40' : 'inset-x-11 bottom-[42px] h-[min(var(--orbit-h,270px),calc(100%-42px-1.5rem))] lg:top-[15%] lg:right-0 lg:bottom-[5%] lg:left-24 lg:h-auto', className)}>
      {!mini && <div aria-hidden className="pointer-events-none absolute -inset-x-[19%] -inset-y-[19%] rounded-[50%] border border-white/5" />}
      <div data-ring aria-hidden className="pointer-events-none absolute inset-0 rounded-[50%] border border-dashed border-mint-border/70 bg-radial from-white/12 to-transparent to-70%" />
      <div data-flow className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
      {slots.map((slot, index) => {
        const seat = seatAt(index)
        const body = <Seat face={seat.id} state={seat.state} size={Math.round(slot.size * scale)} picture={seat.picture} name={seat.name} className="shadow-[0_6px_8px_rgb(0_20_15/0.35)]" />
        return (
          <div key={seat.id} data-pop className={atPlace} style={place(slot)}>
            {onPick && seat.state !== 'open' ? (
              <button type="button" onClick={() => onPick(seat.id)} aria-label={seat.name} className="touch-target flex items-center justify-center rounded-full">
                {body}
              </button>
            ) : (
              body
            )}
            {seat.tag && !mini && (
              <span data-tag className={cn('-mt-1 rounded-full px-2 text-sm font-bold whitespace-nowrap', seat.state === 'turn' ? 'bg-turn text-on-turn' : 'bg-card text-ink')}>{seat.tag}</span>
            )}
          </div>
        )
      })}
      {more &&
        (mini || !onMore ? (
          <span data-more className={cn(atPlace, 'rounded-full bg-card px-1 font-bold text-primary', mini ? 'text-sm' : 'px-3 py-2 text-sm')} style={place(more)}><Roll>{`+${more.count}`}</Roll></span>
        ) : (
          <button data-more type="button" onClick={onMore} aria-label={`${more.count} more people`} className={cn(atPlace, 'touch-target justify-center rounded-full')} style={place(more)}>
            <span style={{ width: more.size, height: more.size }} className="flex items-center justify-center rounded-full bg-card text-sm font-bold text-primary">
              <Roll>{`+${more.count}`}</Roll>
            </span>
          </button>
        ))}
      {front && (
        <div className={atPlace} style={place({ x: 0, y: 1, size: 0, opacity: 1 })}>
          <Seat face={front.id} state={front.state} size={Math.round(67 * scale)} picture={front.picture} name={front.name} />
        </div>
      )}
    </div>
  )
  // On a phone the circle gets the room left under the title, so large text never lands on a face.
  return mini ? orbit : <div className="relative h-full min-h-[10.625rem] flex-1 lg:static">{orbit}</div>
}
