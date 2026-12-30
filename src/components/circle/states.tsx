// The circle with nobody in it yet: loading, problems and "you can't open this".
import mark from '../../assets/app-icon.webp'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { Circle } from './Circle'
import type { SeatState } from './Seat'

/** The small dotted circle with the mark, at the top of list screens. */
export function CornerCircle() {
  return (
    <div aria-hidden className="pointer-events-none absolute -top-4 -right-10 size-40">
      <div className="absolute inset-0 rounded-full border border-dashed border-mint-border/70" />
      {['top-0 left-1/2', 'top-1/2 left-0', 'bottom-3 left-6'].map((spot) => (
        <span key={spot} className={`absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mint-border ${spot}`} />
      ))}
      <img data-morph="mark" src={mark} alt="" className="absolute top-1/2 left-1/2 size-12 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-mint-border" />
    </div>
  )
}

/** `state` fills every place: dashed open seats, or solid bubbles while loading. */
export function EmptyCircle({ state = 'open' }: { state?: SeatState }) {
  const wide = useIsDesktop()
  return (
    <Circle wide={wide} className="[--orbit-h:13.5rem]" seats={Array.from({ length: 7 }, (_, index) => ({ id: String(index), state }))}>
      <img data-morph="mark" src={mark} alt="" className="size-20 rounded-3xl border-2 border-mint-border" />
    </Circle>
  )
}
