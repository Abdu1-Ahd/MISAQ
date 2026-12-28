// Figma "Design System → 6. Motion": motion shows where someone went, and only follows a tap or a
// swipe. At each tap the places of the faces are noted; when the next screen is in, a copy of each
// face travels from its old place to its new one. Screens only mark things:
//   data-circle  the Kameti on screen (faces never fly between two)
//   data-face    a person · data-more the "+N" bubble · data-orbit / data-ring the circle
//   data-arrive  a screen you take your seat on · data-tag a label under a face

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
  sheet?: number
}

const FRESH = 1000
/** Sign-up waits for the server before your seat can move. */
const SEAT_FRESH = 15000
const EASE = 'cubic-bezier(0.3, 0.8, 0.3, 1)'
const STEPS = 12

let before: Snapshot | undefined
const flights = new Set<() => void>()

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
  const sheet = find('[data-sheet]')
  return {
    at: Date.now(),
    scope: screen.dataset.circle!,
    path: location.pathname,
    faces,
    more: more ? boxOf(more) : undefined,
    orbit: orbit ? boxOf(orbit) : undefined,
    ring: ring ? { box: boxOf(ring), node: ring } : undefined,
    sheet: sheet ? sheet.getBoundingClientRect().top : undefined,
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
    const from = olds.get(id)?.[nth]?.box ?? (olds.has(id) ? undefined : old.more)
    return { id, node, box: boxOf(node), from }
  })
  const moreNow = screen.querySelector('[data-more]')
  const more = moreNow ? boxOf(moreNow) : undefined
  const gone = old.faces.filter((face) => !seen.has(face.id))
  const moving = faces.filter((face) => face.from && apart(face.from, face.box) && (onScreen(face.box) || onScreen(face.from)))
  if (!moving.length && !(more && gone.length)) return false

  before = undefined
  for (const land of [...flights]) land()
  if (typeof screen.animate !== 'function') return true
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    for (const { node } of moving) node.animate([{ opacity: 0 }, { opacity: 1 }], 150)
    return true
  }

  const orbitNow = screen.querySelector('[data-orbit]')
  const orbit = orbitNow ? boxOf(orbitNow) : undefined
  const kind = taking ? 'seat' : old.orbit && !orbit ? 'unroll' : !old.orbit && orbit ? 'curl' : 'spin'
  const duration = { seat: 800, unroll: 700, curl: 650, spin: 500 }[kind]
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
    fly(flight, points.map((point, step) => frame(point, from.w + ((face.box.w - from.w) * step) / last, face.box)), duration, () => (face.node.style.visibility = ''))
  }

  // Those now behind "+N" go into it.
  if (more) {
    for (const face of gone.filter((face) => onScreen(face.box))) {
      fly(copy(face.node, face.box), [frame(face.box, face.box.w, face.box), frame(more, more.w * 0.6, face.box, 0)], duration)
    }
  }

  // A label waits for its face.
  for (const tag of screen.querySelectorAll<HTMLElement>('[data-tag]')) tag.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], duration)
  if (!round) slideSheet(screen, old.sheet, duration)
  if (kind !== 'unroll' && kind !== 'curl') return true
  // The dashed ring narrows and fades as the line straightens, and the reverse.
  const narrow = { transform: 'scaleX(0.3)', opacity: 0 }
  const full = { transform: 'none', opacity: 1 }
  if (kind === 'unroll' && old.ring) fly(copy(old.ring.node, old.ring.box), [full, narrow], duration)
  else screen.querySelector('[data-ring]')?.animate([narrow, full], { duration, easing: EASE })
  return true
}

/** Phones: the sheet slides to its new height. */
function slideSheet(screen: HTMLElement, from: number | undefined, duration: number) {
  const sheet = screen.querySelector<HTMLElement>('[data-sheet]')
  if (!sheet || from === undefined || window.matchMedia?.('(width >= 64rem)').matches) return
  const moved = from - sheet.getBoundingClientRect().top
  if (Math.abs(moved) < 2) return
  // The shadow carries the white on below, so no gap shows while it is raised.
  const boxShadow = '0 50vh 0 var(--color-card)'
  sheet.animate([{ transform: `translateY(${moved}px)`, boxShadow }, { transform: 'none', boxShadow }], { duration, easing: EASE })
}

/** Start noting taps and playing the moves. Returns the undo. */
export function watchMotion() {
  const events = ['pointerup', 'click', 'keydown', 'popstate'] as const
  for (const event of events) window.addEventListener(event, snapshot, true)
  // Runs after React has changed the page and before it is painted, so nothing flashes.
  const observer = new MutationObserver(() => void play())
  observer.observe(document.body, { childList: true, subtree: true })
  return () => {
    for (const event of events) window.removeEventListener(event, snapshot, true)
    observer.disconnect()
  }
}
