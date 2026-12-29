// Figma "Design System → 6. Motion": motion shows where someone went, and only follows a tap or a
// swipe. At each tap the places of the faces are noted; when the next screen is in, a copy of each
// face travels from its old place to its new one. Screens only mark things:
//   data-circle  the Kameti on screen (faces never fly between two)
//   data-face    a person · data-more the "+N" bubble · data-orbit / data-ring the circle
//   data-arrive  a screen you take your seat on · data-tag a label under a face
//   data-open    a Kameti's row, with data-open-ring and data-open-name: it opens out into the circle

import { canMove, EASE, SHEET_MS } from '../../utils/motion'
import { follow, watchPlaces } from './follow'

export interface Point {
  x: number
  y: number
}

interface Box extends Point {
  w: number
  h: number
}

interface Face {
  id: string
  box: Box
  node: HTMLElement
}

interface Snapshot {
  at: number
  scope: string
  path: string
  faces: Face[]
  more?: Box
  orbit?: Box
  ring?: { box: Box; node: HTMLElement }
}

const FRESH = 1000
/** Sign-up waits for the server before your seat can move. */
const SEAT_FRESH = 15000
const STEPS = 12

let before: Snapshot | undefined
/** How long the faces now in the air take. */
let flying = 0
const flights = new Set<() => void>()
/** For the faces in the air: look again at where each is going. */
const aims = new Set<() => void>()

/** The page changed under a flight (a phone number arrived and the sheet grew): land where the face is now. */
export function retarget() {
  for (const aim of aims) aim()
}

/** Centre and size of an element. */
function boxOf(element: Element): Box {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2, w: width, h: height }
}

const onScreen = (box: Box) => box.w > 0 && box.y > -box.h && box.y < window.innerHeight + box.h
const apart = (a: Box, b: Box) => Math.abs(a.x - b.x) > 2 || Math.abs(a.y - b.y) > 2 || Math.abs(a.w - b.w) > 2

function read(): Snapshot | undefined {
  const screen = document.querySelector<HTMLElement>('[data-circle]')
  if (!screen) return undefined
  const find = (selector: string) => screen.querySelector<HTMLElement>(selector)
  const faces = [...screen.querySelectorAll<HTMLElement>('[data-face]')].map((node) => {
    const id = node.dataset.face!
    // One already in the air is noted where it is now, so it carries on from there.
    const flying = document.querySelector<HTMLElement>(`[data-flight="${CSS.escape(id)}"]`)
    return { id, node, box: boxOf(flying ?? node) }
  })
  const more = find('[data-more]')
  const orbit = find('[data-orbit]')
  const ring = find('[data-ring]')
  return {
    at: Date.now(),
    scope: screen.dataset.circle!,
    path: location.pathname,
    faces,
    more: more ? boxOf(more) : undefined,
    orbit: orbit ? boxOf(orbit) : undefined,
    ring: ring ? { box: boxOf(ring), node: ring } : undefined,
  }
}

/** Note where everyone is. Called on every tap, swipe, key and phone Back. */
export function snapshot() {
  before = read()
}

/** A point on the orbit's own terms: angle, and distance with 1 on the dashed line. */
const polar = (point: Point, orbit: Box) => {
  const x = (point.x - orbit.x) / (orbit.w / 2)
  const y = (point.y - orbit.y) / (orbit.h / 2)
  return { angle: Math.atan2(y, x), radius: Math.hypot(x, y) }
}

const at = (angle: number, radius: number, orbit: Box): Point => ({
  x: orbit.x + radius * Math.cos(angle) * (orbit.w / 2),
  y: orbit.y + radius * Math.sin(angle) * (orbit.h / 2),
})

/** From one place to another round the circle, the shorter way. */
export function arc(from: Point, to: Point, orbit: Box): Point[] {
  const a = polar(from, orbit)
  const b = polar(to, orbit)
  let turn = b.angle - a.angle
  if (turn > Math.PI) turn -= 2 * Math.PI
  if (turn < -Math.PI) turn += 2 * Math.PI
  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const t = step / STEPS
    return at(a.angle + turn * t, a.radius + (b.radius - a.radius) * t, orbit)
  })
}

/** Round the circle to its left side, in list order from the top, then straight out to the row. */
function unroll(from: Point, to: Point, orbit: Box, order: number): Point[] {
  const angle = -Math.PI / 2 - Math.PI * order
  return [...arc(from, at(angle, 1, orbit), orbit), to]
}

/** A copy that travels above everything, so it passes in front of the sheet and is never clipped. */
function copy(node: HTMLElement, box: Box) {
  const clone = node.cloneNode(true) as HTMLElement
  delete clone.dataset.face
  clone.setAttribute('data-overlay', '')
  Object.assign(clone.style, { position: 'fixed', left: `${box.x - box.w / 2}px`, top: `${box.y - box.h / 2}px`, width: `${box.w}px`, height: `${box.h}px`, margin: '0', zIndex: '60', pointerEvents: 'none', opacity: '1', visibility: 'visible', animation: 'none' })
  clone.setAttribute('aria-hidden', 'true')
  document.body.append(clone)
  return clone
}

function fly(node: HTMLElement, frames: Keyframe[], duration: number, done?: () => void) {
  const animation = node.animate(frames, { duration, easing: EASE, fill: 'both' })
  const land = () => {
    if (!flights.delete(land)) return
    animation.cancel()
    node.remove()
    done?.()
  }
  flights.add(land)
  animation.onfinish = land
  // A page in the background may never finish: a face must not stay hidden.
  setTimeout(land, duration + 200)
  return animation
}

const frame = (point: Point, size: number, box: Box, opacity = 1): Keyframe => ({ transform: `translate(${point.x - box.x}px, ${point.y - box.y}px) scale(${size / box.w})`, opacity })

/** Move from what was noted to what is on screen now. True once the notes have been used. */
export function play(): boolean {
  const old = before
  const screen = document.querySelector<HTMLElement>('[data-circle]')
  if (!old || !screen || screen.dataset.circle !== old.scope) return false
  const taking = screen.hasAttribute('data-arrive')
  // Your seat only travels to the screen it is taken on: elsewhere it moves with its sheet.
  if (old.scope === 'seat' && !taking) return false
  if (Date.now() - old.at > (taking ? SEAT_FRESH : FRESH)) return false
  // A new screen starts at the top (useScreenChange does it too, a moment later than this).
  if (location.pathname !== old.path && window.scrollY) window.scrollTo(0, 0)

  // The nth place a person is drawn pairs with the nth place before (circle and list on a computer).
  const seen = new Map<string, number>()
  const olds = new Map<string, Face[]>()
  for (const face of old.faces) olds.set(face.id, [...(olds.get(face.id) ?? []), face])
  const faces = [...screen.querySelectorAll<HTMLElement>('[data-face]')].map((node) => {
    const id = node.dataset.face!
    const nth = seen.get(id) ?? 0
    seen.set(id, nth + 1)
    const last = olds.get(id)?.[nth]
    const from = last?.box ?? (olds.has(id) ? undefined : old.more)
    const box = boxOf(node)
    // One that only shifted a row or two rides along with its row (follow.ts, same limit).
    const row = last?.node === node ? node.closest('[data-row]') : null
    const rides = Boolean(row && from && Math.abs(box.y - from.y) <= row.getBoundingClientRect().height * 2.5)
    return { id, node, box, from, rides }
  })
  const moreNow = screen.querySelector('[data-more]')
  const more = moreNow ? boxOf(moreNow) : undefined
  const gone = old.faces.filter((face) => !seen.has(face.id))
  // One that is not drawn (no size) has nowhere to fly to.
  const moving = faces.filter((face) => face.from && !face.rides && face.box.w && apart(face.from, face.box) && (onScreen(face.box) || onScreen(face.from)))
  if (!moving.length && !(more && gone.length)) return false

  before = undefined
  for (const land of [...flights]) land()
  aims.clear()
  if (typeof screen.animate !== 'function') return true
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    for (const { node } of moving) node.animate([{ opacity: 0 }, { opacity: 1 }], 150)
    return true
  }

  const orbitNow = screen.querySelector('[data-orbit]')
  const orbit = orbitNow ? boxOf(orbitNow) : undefined
  const kind = taking ? 'seat' : old.orbit && !orbit ? 'unroll' : !old.orbit && orbit ? 'curl' : 'spin'
  const duration = { seat: 800, unroll: 700, curl: 650, spin: 500 }[kind]
  flying = duration
  const round = orbit && old.orbit && !apart(orbit, old.orbit) ? orbit : undefined
  const listed = moving.filter((face) => onScreen(face.box))

  for (const face of moving) {
    const from = face.from!
    const order = Math.max(0, listed.indexOf(face)) / Math.max(1, listed.length - 1)
    const points =
      kind === 'unroll' ? unroll(from, face.box, old.orbit!, order)
      : kind === 'curl' ? unroll(face.box, from, orbit!, order).reverse()
      : round ? arc(from, face.box, round)
      : [from, face.box]
    const last = points.length - 1
    const flight = copy(face.node, face.box)
    flight.dataset.flight = face.id
    face.node.style.visibility = 'hidden'
    // The whole path, bent towards wherever the landing place is now.
    const path = (to: Box) => points.map((point, step) => frame({ x: point.x + ((to.x - face.box.x) * step) / last, y: point.y + ((to.y - face.box.y) * step) / last }, from.w + ((to.w - from.w) * step) / last, face.box))
    const animation = fly(flight, path(face.box), duration, () => (face.node.style.visibility = ''))
    let goal = face.box
    aims.add(() => {
      if (!flight.isConnected) return
      const to = boxOf(face.node)
      if (!to.w || !apart(to, goal)) return
      goal = to
      ;(animation.effect as KeyframeEffect | null)?.setKeyframes(path(to))
    })
  }

  // Those now behind "+N" go into it.
  if (more) {
    for (const face of gone.filter((face) => onScreen(face.box))) {
      fly(copy(face.node, face.box), [frame(face.box, face.box.w, face.box), frame(more, more.w * 0.6, face.box, 0)], duration)
    }
  }

  // A label waits for its face.
  for (const tag of screen.querySelectorAll<HTMLElement>('[data-tag]')) tag.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], duration)
  if (kind !== 'unroll' && kind !== 'curl') return true
  // The dashed ring narrows and fades as the line straightens, and the reverse.
  const narrow = { transform: 'scaleX(0.3)', opacity: 0 }
  const full = { transform: 'none', opacity: 1 }
  if (kind === 'unroll' && old.ring) fly(copy(old.ring.node, old.ring.box), [full, narrow], duration)
  else screen.querySelector('[data-ring]')?.animate([narrow, full], { duration, easing: EASE })
  return true
}

/** The row last tapped, to open the next screen out of. */
let opened: { id: string; at: number; ring: Box; node: HTMLElement; name?: { left: number; top: number; size: number; text: string } } | undefined

function noteRow(event: Event) {
  const row = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-open]') : null
  const ring = row?.querySelector<HTMLElement>('[data-open-ring]')
  if (!row || !ring?.getBoundingClientRect().width) return
  const name = row.querySelector<HTMLElement>('[data-open-name]')
  opened = {
    id: row.dataset.open!,
    at: Date.now(),
    ring: boxOf(ring),
    node: ring,
    name: name ? { left: name.getBoundingClientRect().left, top: name.getBoundingClientRect().top, size: parseFloat(getComputedStyle(name).fontSize), text: name.textContent ?? '' } : undefined,
  }
}

/** A Kameti opens out of its row: the ring grows into the circle and the faces spread from it. */
function openOut(screen: HTMLElement, orbit: Box) {
  const { ring, node, name } = opened!
  opened = undefined
  const grown = Math.max(1, orbit.h / ring.w)
  fly(copy(node, ring), [frame(ring, ring.w, ring), frame(orbit, ring.w * grown, ring, 0)], SHEET_MS)
  // The whole seat, so a name under a face comes with it.
  screen.querySelectorAll<HTMLElement>('[data-orbit] > [data-pop], [data-orbit] > [data-more]').forEach((seat, index) => {
    const box = boxOf(seat)
    seat.animate([{ transform: `translate(${orbit.x - box.x}px, ${orbit.y - box.y}px) scale(0.3)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, delay: 60 + index * 25, easing: EASE, fill: 'backwards' })
  })
  const title = screen.querySelector('h1')
  if (!title || !name || title.textContent !== name.text) return
  // Its own small lift would start the name 8px out of place.
  for (const lift of title.parentElement?.getAnimations?.() ?? []) lift.cancel()
  // The line under it waits, or the name would pass over it.
  title.nextElementSibling?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], SHEET_MS)
  const box = title.getBoundingClientRect()
  const small = name.size / parseFloat(getComputedStyle(title).fontSize)
  title.animate([{ transformOrigin: '0 0', transform: `translate(${name.left - box.left}px, ${name.top - box.top}px) scale(${small})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: SHEET_MS, easing: EASE })
}

/** Back the other way: the circle closes into the row it came from. */
function closeInto(old: Snapshot, row: HTMLElement) {
  const box = boxOf(row)
  if (!box.w || !onScreen(box)) return
  before = undefined
  const orbit = old.orbit!
  const grown = Math.max(1, orbit.h / box.w)
  row.style.visibility = 'hidden'
  fly(copy(row, box), [frame(orbit, box.w * grown, box, 0), frame(box, box.w, box)], SHEET_MS, () => (row.style.visibility = ''))
  for (const face of old.faces.filter((face) => onScreen(face.box))) {
    fly(copy(face.node, face.box), [frame(face.box, face.box.w, face.box), frame(box, box.w * 0.3, face.box, 0)], SHEET_MS)
  }
}

/** Between a list of Kametis and one Kameti's circle, when no face could make the trip. */
function openOrClose() {
  if (!canMove()) return
  const screen = document.querySelector<HTMLElement>('[data-circle]')
  if (!screen) return
  const scope = screen.dataset.circle!
  const orbit = screen.querySelector('[data-orbit]')
  if (opened && Date.now() - opened.at < FRESH && opened.id === scope && orbit && location.pathname.includes(scope)) {
    window.scrollTo(0, 0)
    return openOut(screen, boxOf(orbit))
  }
  if (!before?.orbit || before.scope === scope || Date.now() - before.at > FRESH) return
  const row = screen.querySelector<HTMLElement>(`[data-open="${CSS.escape(before.scope)}"] [data-open-ring]`)
  if (!row) return
  window.scrollTo(0, 0)
  closeInto(before, row)
}

/** Our own copies coming and going are not the screen changing. */
function ownChange(record: MutationRecord): boolean {
  const target = record.target instanceof Element ? record.target : record.target.parentElement
  if (target?.closest('[data-overlay], .roll-ink')) return true
  if (record.type !== 'childList') return false
  return [...record.addedNodes, ...record.removedNodes].every((node) => node instanceof Element && node.hasAttribute('data-overlay'))
}

/** Start noting taps and playing the moves. Returns the undo. */
export function watchMotion() {
  const events = ['pointerup', 'click', 'keydown', 'popstate'] as const
  for (const event of events) window.addEventListener(event, snapshot, true)
  window.addEventListener('click', noteRow, true)
  const unwatch = watchPlaces()
  // Runs after React has changed the page and before it is painted, so nothing flashes.
  const observer = new MutationObserver((records) => {
    if (records.every(ownChange)) return
    // Stops what is gliding first, so faces are aimed at where things will rest.
    const glide = follow()
    flying = 0
    if (records.some((record) => record.type === 'childList')) {
      // Faces made the trip: the row tapped a moment ago has nothing left to open.
      if (play()) opened = undefined
      else openOrClose()
    }
    retarget()
    glide(flying)
  })
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-checked', 'aria-current', 'aria-pressed', 'aria-expanded', 'open'] })
  return () => {
    for (const event of events) window.removeEventListener(event, snapshot, true)
    window.removeEventListener('click', noteRow, true)
    unwatch()
    observer.disconnect()
  }
}
