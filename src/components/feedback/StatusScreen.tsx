import type { ReactNode } from 'react'
import { CircleScreen } from '../circle/CircleScreen'
import { Seat } from '../circle/Seat'
import { EmptyCircle } from '../circle/states'

/** A problem that stops the screen: no access, not found, didn't load (Figma X2 to X4, J5 to J9). */
export function StatusScreen({ title, message, action, back, circle }: {
  title: string
  message: string
  action?: ReactNode
  back?: string
  /** Who is in the Kameti, where that is known; otherwise empty places. */
  circle?: ReactNode
}) {
  const words = (
    <div className="flex flex-col gap-1 pb-4 text-center">
      <h1 className="text-xl font-bold text-ink">{title}</h1>
      <p className="text-base text-ink-muted">{message}</p>
    </div>
  )
  return (
    <CircleScreen back={back} circle={circle ?? <EmptyCircle />} socket={<Seat state="alert" size={60} />}>
      {words}
      {action}
    </CircleScreen>
  )
}
