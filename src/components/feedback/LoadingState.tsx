import { CircleScreen } from '../circle/CircleScreen'
import { Seat } from '../circle/Seat'
import { EmptyCircle } from '../circle/states'
import { usePane } from '../layout/Screen'
import { Spinner } from '../ui/Spinner'

/** Figma X1. Inside a desktop pane there is no room for a circle. */
export function LoadingState() {
  const pane = usePane()
  if (pane) {
    return (
      <div role="status" aria-label="Loading" className="flex justify-center px-6 py-12 text-ink-muted">
        <Spinner />
      </div>
    )
  }
  return (
    <CircleScreen circle={<EmptyCircle state="blank" />} socket={<Seat state="blank" size={60} />}>
      <p role="status" className="pb-24 text-center text-xl font-bold text-ink">
        Opening your Kametis
      </p>
    </CircleScreen>
  )
}
