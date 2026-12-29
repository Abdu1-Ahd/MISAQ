import { useEffect, useRef, useState, type ReactNode } from 'react'
import { canMove, EASE } from '../utils/motion'

const away = { translate: '0 40%', opacity: 0 }
const here = { translate: '0 0', opacity: 1 }

/**
 * A modal <dialog> that slides up when `open` and back down when it is not. `shown` is what to
 * draw: the last open content while it leaves, then nothing.
 */
export function useSlidingDialog(open: boolean, content: ReactNode) {
  const ref = useRef<HTMLDialogElement>(null)
  const before = useRef<HTMLElement | null>(null)
  const kept = useRef<ReactNode>(null)
  /** Where it was seen when the last move was stopped, or where a finger left it. */
  const from = useRef<Keyframe | undefined>(undefined)
  const [present, setPresent] = useState(open)
  // The last open content is kept in a ref: it is new on every render, so state would loop.
  // oxlint-disable-next-line react/refs
  if (open) kept.current = content
  if (open && !present) setPresent(true)

  // Depends on `open` and `present` only, so a parent re-render never moves the focus.
  useEffect(() => {
    const dialog = ref.current
    if (!dialog || !present) return
    const moves = canMove()
    const slide = (frames: Keyframe[], duration: number, fill: FillMode) => {
      const options: KeyframeAnimationOptions = { duration, easing: EASE, fill }
      const fade = dialog.animate([{ opacity: frames[0]!.opacity }, { opacity: frames[1]!.opacity }], { ...options, pseudoElement: '::backdrop' })
      return [dialog.animate(frames, options), fade]
    }

    /** Note where it is, then stop: the next move starts from there. */
    const stop = (running: Animation[]) => {
      const { translate, opacity } = getComputedStyle(dialog)
      from.current = dialog.open && moves ? { translate: !translate || translate === 'none' ? '0 0' : translate, opacity: Number(opacity || 1) } : undefined
      running.forEach((animation) => animation.cancel())
    }

    if (open) {
      if (!dialog.open) {
        from.current = undefined
        before.current = document.activeElement as HTMLElement | null
        dialog.showModal?.()
      }
      dialog.inert = false
      dialog.style.translate = ''
      // Nothing is held once it has arrived, so a finger can move it.
      const running = moves ? slide([from.current ?? away, here], 250, 'backwards') : []
      return () => stop(running)
    }

    const finish = () => {
      clearTimeout(timer)
      dialog.close?.()
      before.current?.focus()
      before.current = null
      setPresent(false)
    }
    // Nothing on it can be tapped while it leaves, so a second tap cannot confirm twice.
    dialog.inert = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const running = moves ? slide([from.current ?? here, away], 180, 'both') : []
    dialog.style.translate = ''
    // A timer, not onfinish: a page in the background may never finish an animation.
    if (moves) timer = setTimeout(finish, 180)
    else finish()
    return () => {
      clearTimeout(timer)
      stop(running)
    }
  }, [open, present])

  // Removed while still open (a link in the sheet was followed): give the focus back.
  useEffect(() => () => before.current?.focus(), [])

  // oxlint-disable-next-line react/refs
  return { ref, shown: present ? kept.current : null }
}
