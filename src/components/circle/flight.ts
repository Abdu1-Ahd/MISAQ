// Copies that travel above the page. Faces (motion.ts) and shared elements (morph.ts) use these.

import { EASE } from '../../utils/motion'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export const flights = new Set<() => void>()
/** For the things in the air: look again at where each is going. */
export const aims = new Set<() => void>()

/** The page changed under a flight (a phone number arrived and the sheet grew): land where it is now. */
export function retarget() {
  for (const aim of aims) aim()
}

/** Centre and size of an element. */
export function boxOf(element: { getBoundingClientRect(): DOMRect }): Box {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2, w: width, h: height }
}

/** Marks a copy must lose, or it would be followed and flown as if it were the real thing. */
const MARKS = ['id', 'data-circle', 'data-sheet', 'data-sheet-body', 'data-part', 'data-flow', 'data-row', 'data-face', 'data-more', 'data-orbit', 'data-ring', 'data-thumb', 'data-swap', 'data-morph', 'data-pop', 'data-open', 'data-open-ring', 'data-tag', 'data-arrive']

export function unmark(node: HTMLElement) {
  for (const element of [node, ...node.querySelectorAll('*')]) for (const name of MARKS) element.removeAttribute(name)
  node.setAttribute('data-overlay', '')
  node.setAttribute('aria-hidden', 'true')
  node.inert = true
}

/** A copy that travels above everything, so it passes in front of the sheet and is never clipped. */
export function copy(node: HTMLElement, box: Box, zIndex = 60) {
  const clone = node.cloneNode(true) as HTMLElement
  unmark(clone)
  Object.assign(clone.style, { position: 'fixed', left: `${box.x - box.w / 2}px`, top: `${box.y - box.h / 2}px`, width: `${box.w}px`, height: `${box.h}px`, margin: '0', zIndex: String(zIndex), pointerEvents: 'none', opacity: '1', visibility: 'visible', animation: 'none' })
  document.body.append(clone)
  return clone
}

/** Animates a copy, then removes it. */
export function fly(node: HTMLElement, frames: Keyframe[], duration: number, done?: () => void, easing = EASE) {
  const animation = node.animate(frames, { duration, easing, fill: 'both' })
  const land = () => {
    if (!flights.delete(land)) return
    animation.cancel()
    node.remove()
    done?.()
  }
  flights.add(land)
  animation.onfinish = land
  // A page in the background may never finish: nothing must stay hidden.
  setTimeout(land, duration + 200)
  return animation
}
