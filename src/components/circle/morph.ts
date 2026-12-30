// From one screen to the next. The old screen fades out over the new one, and whatever carries the
// same `data-morph` key on both travels from its old place to its new one. Screens only give keys:
//   data-morph="kameti:…", "person:…", "count:…"  words: they move and grow as words
//   data-morph anything else                       a block: the old one fades into the new

import { canMove, EASE_IN_OUT, SHEET_MS, SMALL_MS } from '../../utils/motion'
import { aims, boxOf, copy, fly, unmark, type Box } from './flight'

interface Words {
  text: string
  font: Partial<CSSStyleDeclaration>
  size: number
  color: string
}

interface Shared {
  key: string
  box: Box
  node: HTMLElement
  words?: Words
  tapped: boolean
  /** Its place among the screen's keyed elements, to find it again in the copy of the screen. */
  index: number
  inRow: boolean
}

interface Screen {
  at: number
  shared: Shared[]
  page?: { node: HTMLElement; box: Box; scrolled: number[] }
}

const FRESH = 1000
const WORDS = /(^|:)(kameti|person|count):/

let before: Screen | undefined
const inAir = new Set<() => void>()
/** Which of several same keys something last left from, so Back returns to it. */
const leftFrom = new Map<string, number>()

const seen = (box: Box) => box.w > 0 && box.h > 0 && box.y > -box.h && box.y < window.innerHeight + box.h

/** A person belongs to one Kameti: theirs never travels to another's. */
const keyIn = (main: HTMLElement, node: HTMLElement): string => (node.dataset.morph!.startsWith('person:') ? `${main.dataset.circle}:${node.dataset.morph}` : node.dataset.morph!)

/** The words themselves, not the full-width box round them. */
function measure(node: HTMLElement, key: string): { box: Box; words?: Words } {
  if (!WORDS.test(key)) return { box: boxOf(node) }
  const range = document.createRange()
  range.selectNodeContents(node)
  if (typeof range.getBoundingClientRect !== 'function') return { box: boxOf(node) }
  const style = getComputedStyle(node)
  const { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, fontVariantNumeric } = style
  return { box: boxOf(range), words: { text: node.textContent ?? '', font: { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, fontVariantNumeric }, size: parseFloat(fontSize) || 16, color: style.color } }
}

/** Note the screen as it is. Called on every tap, swipe, key and phone Back. */
export function noteScreen(event?: Event) {
  if (!canMove()) return
  const { target: from, key: pressed, type } = (event ?? {}) as Partial<KeyboardEvent>
  // Typing changes no screen, and a click follows its own pointerup, already noted.
  if (type === 'keydown' && pressed !== 'Enter' && pressed !== 'Escape' && from instanceof Element && from.matches('input, textarea, select')) return
  if (type === 'click' && before && Date.now() - before.at < 100) return
  const main = document.querySelector<HTMLElement>('main')
  if (!main || main.hasAttribute('data-loading')) return
  const target = event?.target instanceof Element ? event.target.closest('a, button, li') : null
  const shared = [...main.querySelectorAll<HTMLElement>('[data-morph]')].map((node, index) => {
    const key = keyIn(main, node)
    // One already in the air is noted where it is now, so it carries on from there.
    const flying = document.querySelector<HTMLElement>(`[data-morph-flight="${key}"]`)
    const found = measure(node, key)
    // Cloned now: a step in place may give the same element other words.
    return { key, ...found, box: flying ? boxOf(flying) : found.box, node: node.cloneNode(true) as HTMLElement, tapped: Boolean(target?.contains(node)), index, inRow: Boolean(node.closest('[data-row]')) }
  })
  const scrolled = [...main.querySelectorAll<HTMLElement>('*')].map((element) => element.scrollTop)
  before = { at: Date.now(), shared, page: { node: main.cloneNode(true) as HTMLElement, box: boxOf(main), scrolled } }
}

/** The words as one loose line of their own, free of the box they were in. */
function wordsCopy(words: Words, box: Box) {
  const node = document.createElement('span')
  node.textContent = words.text
  Object.assign(node.style, words.font, { color: words.color, display: 'block', textAlign: 'left', overflowWrap: 'anywhere' })
  // A pixel spare, or rounding wraps the last word.
  return copy(node, { x: box.x + 0.5, y: box.y, w: box.w + 1, h: box.h })
}

const place = (to: Box, from: Box, sx: number, sy: number) => `translate(${to.x - to.w / 2 - (from.x - from.w / 2)}px, ${to.y - to.h / 2 - (from.y - from.h / 2)}px) scale(${sx}, ${sy})`

function travel(old: Shared, node: HTMLElement, now: { box: Box; words?: Words }) {
  const hidden = () => (node.style.opacity = '0')
  const show = () => (node.style.opacity = '')
  const same = old.words && now.words && old.words.text === now.words.text ? now.words.size / old.words.size : undefined
  // Same words on as many lines: one copy grows into them. Otherwise old fades into new.
  const grows = same !== undefined && Math.abs(now.box.w / old.box.w - same) < same * 0.2
  const copies: [HTMLElement, Box, (to: Box) => Keyframe[]][] = []
  const start = { transformOrigin: '0 0', transform: 'none' }

  if (grows) {
    const flight = wordsCopy(old.words!, old.box)
    copies.push([flight, old.box, (to) => [{ ...start, color: old.words!.color }, { transformOrigin: '0 0', transform: place(to, old.box, same, same), color: now.words!.color }]])
  } else {
    const leaving = old.words ? wordsCopy(old.words, old.box) : copy(old.node, old.box)
    copies.push([leaving, old.box, (to) => [{ ...start, opacity: 1 }, { opacity: 0, offset: 0.7 }, { transformOrigin: '0 0', transform: place(to, old.box, to.w / old.box.w, old.words ? to.w / old.box.w : to.h / old.box.h), opacity: 0 }]])
    const coming = now.words ? wordsCopy(now.words, now.box) : copy(node, now.box)
    const back = place(old.box, now.box, old.box.w / now.box.w, now.words ? old.box.w / now.box.w : old.box.h / now.box.h)
    copies.push([coming, now.box, (to) => [{ transformOrigin: '0 0', transform: back, opacity: 0 }, { opacity: 0, offset: 0.2 }, { transformOrigin: '0 0', transform: place(to, now.box, 1, 1), opacity: 1 }]])
  }

  hidden()
  for (const [flight, , path] of copies) {
    flight.dataset.morphFlight = old.key
    const animation = fly(flight, path(now.box), SHEET_MS, () => (inAir.delete(stop), show()), EASE_IN_OUT)
    const stop = () => animation.finish?.()
    inAir.add(stop)
    let goal = now.box
    aims.add(() => {
      if (!flight.isConnected || !node.isConnected) return
      const to = measure(node, old.key).box
      if (!to.w || (Math.abs(to.x - goal.x) < 2 && Math.abs(to.y - goal.y) < 2)) return
      goal = to
      ;(animation.effect as KeyframeEffect | null)?.setKeyframes(path(to))
    })
  }
}

/**
 * Call once the next screen is in, before anything glides. `keepScroll` is false for a new address,
 * which starts at the top. Returns false when there was no tap to answer (live data).
 */
export function morph(keepScroll: boolean): boolean {
  const old = before
  const main = document.querySelector<HTMLElement>('main')
  if (!old || !main || !canMove() || document.hidden || Date.now() - old.at > FRESH) return false
  before = undefined
  for (const stop of [...inAir]) stop()
  inAir.clear()
  if (!keepScroll && window.scrollY) window.scrollTo(0, 0)

  const paired = new Set<number>()
  const nodes = [...main.querySelectorAll<HTMLElement>('[data-morph]')]
  for (const key of new Set(old.shared.map((shared) => shared.key))) {
    const olds = old.shared.filter((shared) => shared.key === key)
    const news: HTMLElement[] = nodes.filter((node) => keyIn(main, node) === key)
    if (!news.length) continue
    const from = olds.find((shared) => shared.tapped && seen(shared.box)) ?? olds.find((shared) => seen(shared.box))
    if (!from) continue
    const node = news.length > 1 ? (news[leftFrom.get(key) ?? 0] ?? news[0]!) : news[0]!
    if (olds.length > 1) leftFrom.set(key, olds.indexOf(from))
    // A title still lifting into place would be aimed at 8px low.
    for (let at = node.parentElement; at && at !== main; at = at.parentElement) if (at.classList.contains('animate-rise')) for (const lift of at.getAnimations?.() ?? []) lift.cancel()
    const now = measure(node, key)
    if (!seen(now.box)) continue
    const moved = Math.abs(now.box.x - from.box.x) > 2 || Math.abs(now.box.y - from.box.y) > 2 || Math.abs(now.box.w - from.box.w) > 2 || now.words?.text !== from.words?.text
    // One that stays as it was is left to the screens' cross-fade.
    if (!moved) continue
    // From row to row a long way, names would cross and be read through each other: they fade instead.
    if (from.inRow && node.closest('[data-row]') && Math.abs(now.box.y - from.box.y) > now.box.h * 2.5) continue
    paired.add(from.index)
    travel(from, node, now)
  }

  leave(old, main, paired)
  return true
}

/** The old screen, fading over the new one, without what is travelling. */
function leave(old: Screen, main: HTMLElement, paired: Set<number>) {
  const page = old.page
  if (!page) return
  // Those on the new screen, and those flying away to somewhere else.
  const faces = new Set([...main.querySelectorAll<HTMLElement>('[data-face]')].map((node) => node.dataset.face))
  for (const flight of document.querySelectorAll<HTMLElement>('[data-flight]')) faces.add(flight.dataset.flight)
  if (document.querySelector('[data-flight-ring]')) for (const ring of page.node.querySelectorAll<HTMLElement>('[data-ring]')) ring.style.visibility = 'hidden'
  for (const node of page.node.querySelectorAll<HTMLElement>('[data-face]')) if (faces.has(node.dataset.face)) node.style.visibility = 'hidden'
  page.node.querySelectorAll<HTMLElement>('[data-morph]').forEach((node, index) => {
    if (paired.has(index)) node.style.visibility = 'hidden'
  })
  unmark(page.node)
  page.node.setAttribute('data-leaving', '')
  const { box } = page
  Object.assign(page.node.style, { position: 'fixed', left: `${box.x - box.w / 2}px`, top: `${box.y - box.h / 2}px`, width: `${box.w}px`, height: `${box.h}px`, minHeight: '0', margin: '0', zIndex: '20', pointerEvents: 'none', animation: 'none' })
  for (const element of page.node.querySelectorAll<HTMLElement>('*')) element.style.animation = 'none'
  document.body.append(page.node)
  page.node.querySelectorAll('*').forEach((element, index) => {
    if (page.scrolled[index]) element.scrollTop = page.scrolled[index]!
  })
  // After the scrolls: they are matched by position.
  for (const node of page.node.querySelectorAll('dialog')) node.remove()
  fly(page.node, [{ opacity: 1 }, { opacity: 0 }], SMALL_MS, undefined, EASE_IN_OUT)
}
