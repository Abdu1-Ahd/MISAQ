import { CircleScreen } from '../circle/CircleScreen'
import { Seat } from '../circle/Seat'
import { EmptyCircle } from '../circle/states'

/** Figma X1. */
export function LoadingState() {
  return (
    <CircleScreen loading circle={
      // Waits before showing, so a quick load does not flash.
      <div className="animate-late flex flex-1 flex-col"><EmptyCircle state="blank" /></div>
    } socket={<Seat state="blank" size={60} />}>
      <p role="status" className="animate-late pb-24 text-center text-xl font-bold text-ink">
        Opening your Kametis
      </p>
    </CircleScreen>
  )
}
