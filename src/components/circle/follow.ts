// Things that stay on screen glide from where they were to where they are now: the sheet, what is
// in it, rows of a list, the highlight of a chosen option. Screens only mark things:
//   data-sheet, data-sheet-body, data-part  the sheet and its blocks
//   data-row    a row: it slides, fades in, and fades out where it was
//   data-thumb  the highlight behind the chosen option, one of each name
//   data-swap   one of each name: a new element in its place grows out of the old one
//   data-flow   a box whose children glide, fade in and fade out
//   data-pop    a face or its mark: it springs up when it is new on a screen already there
// Every place is measured from the marked thing round it, so moves inside moves add up.

import { canMove, EASE, EASE_IN_OUT, SHEET_MS, SMALL_MS } from '../../utils/motion'

const FOLLOWED = 'main, [data-sheet], [data-sheet-body] > :not(dialog), [data-part], [data-row], [data-thumb], [data-swap], [data-flow] > :not(dialog), [data-pop], main [data-orbit]'

interface Note {
  node: HTMLElement
  /** The screen it was on: rows and blocks only move within one. */
  scope: string
  x: number
  y: number
  w: number
  h: number
  /** Where on the page, for a copy of something that has gone. */
  left: number
  top: number
  parent?: unknown
}

type Notes = Map<unknown, Note>

let notes: Notes = new Map()
/** Scrolled since the places were noted. */
let stale = false
const running = new Set<Animation>()

const keyOf = (node: HTMLElement): unknown =>
  node.dataset.thumb ? `thumb:${node.dataset.thumb}` : node.dataset.swap ? `swap:${node.dataset.swap}` : node.hasAttribute('data-sheet') ? 'sheet' : node.hasAttribute('data-orbit') ? 'orbit' : node

// The address, the Kameti and the title: a person or a step opened in place is another screen.
export const scopeNow = () => {
  const main = document.querySelector<HTMLElement>('main')
  return `${location.pathname}|${main?.dataset.circle ?? ''}|${main?.dataset.view ?? ''}|${main?.querySelector('h1')?.textContent ?? ''}`
}

function measure(): Notes {
  const found: Notes = new Map()
  const scope = scopeNow()
  for (const node of document.querySelectorAll<HTMLElement>(FOLLOWED)) {
    if (node.closest('[data-overlay]')) continue
    const rect = node.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    const round = node.parentElement?.closest<HTMLElement>(FOLLOWED)
    // What is outside a screen (the screen itself, banners, toasts) is measured on the page.
    const origin = round?.getBoundingClientRect() ?? { left: -window.scrollX, top: -window.scrollY }
    found.set(keyOf(node), {
      node,
      scope,
      x: rect.left - origin.left,
      y: rect.top - origin.top,
      w: rect.width,
      h: rect.height,
      left: rect.left + window.scrollX,
      top: rect.top + window.scrollY,
      parent: round ? keyOf(round) : undefined,
    })
  }
  return found
}

function animate(node: Element, frames: Keyframe[], duration: number, easing: string) {
  const animation = node.animate(frames, { duration, easing })
  running.add(animation)
  animation.onfinish = () => running.delete(animation)
  return animation
}

/** A copy of something that has gone, fading where it was. */
function ghost(was: Note, to?: Note) {
  const copy = was.node.cloneNode(true) as HTMLElement
  for (const element of [copy, ...copy.querySelectorAll('*')]) {
    for (const name of ['id', 'data-row', 'data-face', 'data-more', 'data-thumb', 'data-swap', 'data-morph', 'data-flow', 'data-pop', 'data-open']) element.removeAttribute(name)
  }
  copy.setAttribute('data-overlay', '')
  copy.setAttribute('aria-hidden', 'true')
  copy.inert = true
  Object.assign(copy.style, { position: 'fixed', left: `${was.left - window.scrollX}px`, top: `${was.top - window.scrollY}px`, width: `${was.w}px`, height: `${was.h}px`, margin: '0', zIndex: '30', pointerEvents: 'none', transformOrigin: '0 0', animation: 'none' })
  document.body.append(copy)
  // A row leaves sideways; anything else fades where it was.
  const end = to ? `translate(${to.left - was.left}px, ${to.top - was.top}px) scale(${to.w / was.w}, ${to.h / was.h})` : was.node.hasAttribute('data-row') ? 'translateX(1.5rem)' : 'none'
  copy.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: end }], { duration: SMALL_MS, easing: EASE_IN_OUT, fill: 'forwards' })
  setTimeout(() => copy.remove(), SMALL_MS)
}

const inSight = (note: Note) => note.top - window.scrollY < window.innerHeight && note.top + note.h - window.scrollY > 0

function glide(was: Notes, now: Notes, drift: Notes | undefined, flew: number, scrolled: boolean) {
  const phone = !window.matchMedia?.('(width >= 64rem)').matches
  const screens = new Set([...was.values()].map((note) => note.scope))
  for (const [key, note] of now) {
    const old = was.get(key)
    const { node } = note
    if (scrolled && note.parent === 'sheet') continue
    const thumb = node.hasAttribute('data-thumb')
    if (node.hasAttribute('data-pop')) {
      // Faces that fly make their own entrance.
      if (!old && !flew && screens.has(note.scope) && was.has(note.parent) && inSight(note)) animate(node, [{ transform: 'scale(0.4)', opacity: 0 }, { transform: 'none' }], SHEET_MS, EASE)
      continue
    }
    if (!old) {
      // Something new on the same screen; a new screen fades in as a whole (CSS).
      // It waits a moment, or it would be read through whatever is still sliding out of its place.
      if (screens.has(note.scope) && was.has(note.parent) && !thumb && key !== 'sheet' && inSight(note)) animate(node, [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], SHEET_MS, EASE_IN_OUT)
      continue
    }
    // Where it was seen, if it was still moving.
    const seen = drift?.get(key)
    const dx = old.x - note.x + (seen ? seen.x - note.x : 0)
    const dy = old.y - note.y + (seen ? seen.y - note.y : 0)
    if (key === 'sheet') {
      if (!phone || Math.abs(dy) < 2) continue
      animate(node, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], flew || SHEET_MS, EASE)
    } else if (key === 'orbit') {
      // The circle hangs from the sheet. Faces in the air find their own way.
      const down = old.y + old.h - (note.y + note.h) + (seen ? seen.y + seen.h - (note.y + note.h) : 0)
      if (phone && !flew && old.scope === note.scope && Math.abs(down) >= 2) animate(node, [{ transform: `translateY(${down}px)` }, { transform: 'none' }], SHEET_MS, EASE)
    } else if (thumb) {
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(old.w - note.w) < 1) continue
      node.style.transformOrigin = '0 0'
      animate(node, [{ transform: `translate(${dx}px, ${dy}px) scale(${old.w / note.w}, ${old.h / note.h})` }, { transform: 'none' }], SHEET_MS, EASE_IN_OUT)
    } else if (old.scope !== note.scope) {
      continue
    } else if (node.hasAttribute('data-swap') && old.node !== node) {
      node.style.transformOrigin = '0 0'
      animate(node, [{ transform: `translate(${dx}px, ${dy}px) scale(${old.w / note.w}, ${old.h / note.h})`, opacity: 0 }, { opacity: 0, offset: 0.25 }, { transform: 'none', opacity: 1 }], SHEET_MS, EASE_IN_OUT)
      ghost(old, note)
    } else if ((Math.abs(dx) >= 1 || Math.abs(dy) >= 1) && (inSight(note) || inSight(old))) {
      // A row going a long way would be read across all the others: it comes up where it lands.
      if (node.hasAttribute('data-row') && Math.abs(dy) > note.h * 2.5) animate(node, [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], SHEET_MS, EASE_IN_OUT)
      // What sits straight on the sheet moves in step with it, so a footer pinned below stays put.
      else animate(node, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], (note.parent === 'sheet' && flew) || SHEET_MS, note.parent === 'sheet' ? EASE : EASE_IN_OUT)
    }
  }
  const here = scopeNow()
  for (const [key, old] of was) {
    if (now.has(key) || old.scope !== here || old.node.isConnected || !inSight(old) || old.node.matches('main, [data-sheet], [data-thumb], [data-pop], [data-orbit]')) continue
    // Only the outermost of what left: its children go with it.
    const parent = was.get(old.parent)
    if (!parent || parent.node.isConnected) ghost(old)
  }
}

/**
 * Call after the page has changed and before anything else moves: it stops what is moving, so the
 * page can be measured as it will be. Call the result to glide, with how long faces are flying.
 */
export function follow(): (flew: number) => void {
  // The loading screen has a sheet of its own, gone again in a moment: not a place to glide to.
  if (!canMove() || document.querySelector('main[data-loading]')) return () => {}
  const dragged = document.querySelectorAll<HTMLElement>('[data-sheet][data-dragged]')
  const drift = running.size || dragged.length ? measure() : undefined
  for (const animation of running) animation.cancel()
  running.clear()
  for (const node of dragged) {
    delete node.dataset.dragged
    node.style.translate = ''
  }
  const now = measure()
  return (flew) => {
    const was = notes
    const scrolled = stale
    notes = now
    stale = false
    if (!document.hidden) glide(was, now, drift, flew, scrolled)
  }
}

/** Take the places again without moving anything. */
function note() {
  if (running.size || !canMove() || document.querySelector('main[data-loading]')) return
  notes = measure()
  stale = false
}

/** Things move without the page changing: scrolling, turning the phone, a picture arriving. */
export function watchPlaces(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  // Once things are still again, not on every frame of a scroll.
  const later = () => {
    clearTimeout(timer)
    timer = setTimeout(note, 80)
  }
  const resized = () => {
    for (const animation of running) animation.cancel()
    running.clear()
    later()
  }
  const scrolled = () => {
    stale = true
    later()
  }
  window.addEventListener('resize', resized)
  document.addEventListener('scroll', scrolled, true)
  for (const event of ['load', 'transitionend', 'animationend']) document.addEventListener(event, later, true)
  return () => {
    clearTimeout(timer)
    window.removeEventListener('resize', resized)
    document.removeEventListener('scroll', scrolled, true)
    for (const event of ['load', 'transitionend', 'animationend']) document.removeEventListener(event, later, true)
  }
}
