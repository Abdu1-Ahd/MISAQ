import { useRef, type PointerEvent } from 'react'
import { canMove, EASE, SMALL_MS } from '../utils/motion'

/**
 * A handle that is tapped or pulled up and down, taking `target` with it.
 * `give` says how far the target goes for a pull of `dy` pixels. `done` gets the pull when the
 * finger lifts and says whether it did something; if not, the target springs back.
 * A pull also ends in a click: `endedPull()` says so, once.
 */
export function usePull(target: (handle: HTMLElement) => HTMLElement | null, give: (dy: number) => number, done: (dy: number) => boolean) {
  const from = useRef<number | null>(null)
  const pulled = useRef(false)

  const settle = (node: HTMLElement) => {
    if (node.dataset.dragged === undefined) return
    const { translate } = node.style
    delete node.dataset.dragged
    node.style.translate = ''
    node.animate([{ translate }, { translate: '0 0' }], { duration: SMALL_MS, easing: EASE })
  }

  const release = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
    if (from.current === null) return
    const dy = cancelled ? 0 : event.clientY - from.current
    from.current = null
    const node = target(event.currentTarget)
    // Once it has moved under the finger, letting go is not a tap.
    pulled.current = Math.abs(dy) > 30 || node?.dataset.dragged !== undefined
    if (!done(dy) && node) settle(node)
  }

  return {
    endedPull: () => {
      const was = pulled.current
      pulled.current = false
      return was
    },
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        from.current = event.clientY
        pulled.current = false
        event.currentTarget.setPointerCapture?.(event.pointerId)
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (from.current === null || !canMove()) return
        const dy = event.clientY - from.current
        const node = target(event.currentTarget)
        // A tap wobbles a little.
        if (!node || (Math.abs(dy) < 12 && node.dataset.dragged === undefined)) return
        node.dataset.dragged = ''
        node.style.translate = `0 ${give(dy)}px`
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => release(event, false),
      onPointerCancel: (event: PointerEvent<HTMLElement>) => release(event, true),
    },
  }
}
