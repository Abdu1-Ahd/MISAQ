import type { ReactNode } from 'react'
import { CircleScreen } from '../circle/CircleScreen'
import { Seat } from '../circle/Seat'
import { EmptyCircle } from '../circle/states'
import { usePane } from '../layout/Screen'

/** A problem that stops the screen: no access, not found, didn't load (Figma X2 to X4, J5 to J9). */
export function StatusScreen({ title, message, action, back }: { title: string; message: string; action?: ReactNode; back?: string }) {
  const pane = usePane()
  const words = (
    <div className="flex flex-col gap-1 pb-4 text-center">
      <h1 className="text-xl font-bold text-ink">{title}</h1>
      <p className="text-base text-ink-muted">{message}</p>
    </div>
  )
  if (pane) {
    return (
      <div className="flex w-full flex-col rounded-2xl border border-border-subtle bg-card p-4 pt-16">
        {words}
        <div className="flex flex-col gap-2">{action}</div>
      </div>
    )
  }
  return (
    <CircleScreen back={back} circle={<EmptyCircle />} socket={<Seat state="alert" size={60} />}>
      {words}
      {action}
    </CircleScreen>
  )
}
