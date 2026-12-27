// The circle with nobody in it yet: loading, problems and "you can't open this".
import mark from '../../assets/app-icon.webp'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { Circle } from './Circle'
import type { SeatState } from './Seat'

/** `state` fills every place: dashed open seats, or solid bubbles while loading. */
export function EmptyCircle({ state = 'open' }: { state?: SeatState }) {
  const wide = useIsDesktop()
  return (
    <Circle wide={wide} className="[--orbit-h:13.5rem]" seats={Array.from({ length: 7 }, (_, index) => ({ id: String(index), state }))}>
      <img src={mark} alt="" className="size-20 rounded-3xl border-2 border-mint-border" />
    </Circle>
  )
}
