import { Component, createRef } from 'react'
import { canMove, EASE_IN_OUT, ROLL_MS } from '../../utils/motion'
import { rollSteps, wheel } from './rollDiff'

// Text that changes like an odometer. The text itself is ordinary text, so it reads, wraps and
// scales as usual; while it changes it is hidden and drawn again, character by character, in an
// overlay that holds no text of its own (CSS draws it from `data-g`).

interface Glyph {
  char: string
  x: number
  y: number
  w: number
  h: number
}

interface Before {
  glyphs: Map<number, Glyph>
  box: DOMRect
}

/** What each `id` last said, so a change made on another screen still rolls when this one opens. */
const remembered = new Map<string, string>()

const STAGGER_MS = 35

/** Where every visible character is now, by its place in the text. */
function readText(node: Node): Map<number, Glyph> {
  const glyphs = new Map<number, Glyph>()
  const range = document.createRange()
  let offset = 0
  Array.from(node.textContent ?? '').forEach((char, index) => {
    range.setStart(node, offset)
    offset += char.length
    range.setEnd(node, offset)
    if (/\s/.test(char)) return
    const { left, top, width, height } = range.getBoundingClientRect()
    if (width) glyphs.set(index, { char, x: left, y: top, w: width, h: height })
  })
  return glyphs
}

/** The same, part-way through a roll, so a new change carries on from what is on screen. */
function readInk(ink: Element): Map<number, Glyph> {
  const glyphs = new Map<number, Glyph>()
  for (const cell of ink.querySelectorAll<HTMLElement>('[data-i]')) {
    const box = cell.getBoundingClientRect()
    const strip = cell.firstElementChild as HTMLElement
    const chars = strip.dataset.g!.split('\n')
    const top = strip.getBoundingClientRect().top
    const at = Math.min(chars.length - 1, Math.max(0, Math.round((box.top - top) / box.height)))
    glyphs.set(Number(cell.dataset.i), { char: chars[at]!, x: box.left, y: top + at * box.height, w: Number(cell.dataset.w), h: box.height })
  }
  return glyphs
}

/** Of left, middle and right, the edge of the box that stayed put is the one the text hangs from. */
function shiftOf(old: DOMRect, now: DOMRect): number {
  const moves = [now.left - old.left, now.left + now.width / 2 - (old.left + old.width / 2), now.right - old.right]
  return moves.reduce((best, move) => (Math.abs(move) < Math.abs(best) ? move : best))
}

export class Roll extends Component<{ children: string | number; id?: string }> {
  private box = createRef<HTMLSpanElement>()
  private text = createRef<HTMLSpanElement>()
  private ink = createRef<HTMLSpanElement>()
  private timer: ReturnType<typeof setTimeout> | undefined
  /** What it said when last seen. Kept, so a mount run twice (StrictMode) still rolls. */
  private came: string | undefined

  componentDidMount() {
    const { id } = this.props
    if (id === undefined) return
    const now = String(this.props.children)
    const was = (this.came ??= remembered.get(id) ?? now)
    remembered.set(id, now)
    const node = this.text.current?.firstChild
    if (was === now || !node || !canMove()) return
    // Measured as it was, then put back, all before anything is drawn.
    node.textContent = was
    const before = this.read()
    node.textContent = now
    this.roll(was, before)
  }

  getSnapshotBeforeUpdate(old: { children: string | number }): Before | null {
    if (String(old.children) === String(this.props.children) || !canMove()) return null
    return this.read()
  }

  componentDidUpdate(old: { children: string | number }, _state: unknown, before?: Before | null) {
    if (this.props.id !== undefined) remembered.set(this.props.id, String(this.props.children))
    if (before) this.roll(String(old.children), before)
  }

  componentWillUnmount() {
    this.rest()
  }

  private read(): Before {
    const box = this.box.current!
    const ink = this.ink.current!
    const node = this.text.current!.firstChild
    const glyphs = ink.firstChild ? readInk(ink) : node ? readText(node) : new Map<number, Glyph>()
    return { glyphs, box: box.getBoundingClientRect() }
  }

  private rest = () => {
    clearTimeout(this.timer)
    this.ink.current?.replaceChildren()
    this.box.current?.classList.remove('roll-rolling')
  }

  private roll(oldText: string, before: Before) {
    this.rest()
    const box = this.box.current!
    const ink = this.ink.current!
    const node = this.text.current!.firstChild
    if (!node || document.hidden) return
    const now = box.getBoundingClientRect()
    // Off the screen, or not shown at all.
    if (!now.width || now.bottom < 0 || now.top > window.innerHeight) return
    // Before measuring: this is what the overlay is placed against.
    box.classList.add('roll-rolling')
    const glyphs = readText(node)
    const origin = ink.getBoundingClientRect()
    const dx = shiftOf(before.box, now) - origin.left
    const dy = now.top - before.box.top - origin.top
    // Mid-roll the screen may show other digits than the old text had.
    const shown = Array.from(oldText)
    for (const [index, glyph] of before.glyphs) shown[index] = glyph.char
    const { steps, direction } = rollSteps(shown.join(''), String(this.props.children))
    const turning = steps.filter((step) => step.turn).map((step) => step.to!)
    turning.sort((a, b) => b - a)

    const cells: [HTMLElement, () => void][] = []
    for (const step of steps) {
      const was = step.from === undefined ? undefined : before.glyphs.get(step.from)
      const now = step.to === undefined ? undefined : glyphs.get(step.to)
      const glyph = now ?? was
      if (!glyph) continue
      const x = now ? now.x - origin.left : was!.x + dx
      const y = now ? now.y - origin.top : was!.y + dy
      const h = glyph.h
      const strip = document.createElement('i')
      const cell = document.createElement('i')
      cell.append(strip)
      Object.assign(cell.style, { left: `${x}px`, top: `${y}px`, width: `${Math.max(now?.w ?? 0, was?.w ?? 0) + 1}px`, height: `${h}px`, lineHeight: `${h}px` })
      // A leaving character has no place in the new text, so a later roll does not read it.
      if (now) Object.assign(cell.dataset, { i: String(step.to), w: String(now.w) })
      const delay = step.turn ? Math.min(turning.indexOf(step.to!), 5) * STAGGER_MS : 0
      const timing: KeyframeAnimationOptions = { duration: ROLL_MS, delay, easing: EASE_IN_OUT, fill: 'both' }
      const move = was && now ? `translate(${was.x + dx - x}px, ${was.y + dy - y}px)` : undefined
      let play: () => void
      if (step.turn && was && now) {
        const passed = wheel(was.char, now.char, step.turn)
        const chars = step.turn === 1 ? passed : [...passed].reverse()
        const far = -(chars.length - 1) * h
        strip.dataset.g = chars.join('\n')
        cell.className = 'roll-wheel'
        play = () => {
          cell.animate([{ transform: move! }, { transform: 'none' }], timing)
          strip.animate([{ transform: `translateY(${step.turn === 1 ? 0 : far}px)` }, { transform: `translateY(${step.turn === 1 ? far : 0}px)` }], timing)
        }
      } else {
        strip.dataset.g = glyph.char
        const away = `translateY(${h * 0.5 * direction}px)`
        play = () => {
          if (move) cell.animate([{ transform: move }, { transform: 'none' }], timing)
          else if (now) cell.animate([{ transform: away, opacity: 0 }, { transform: 'none', opacity: 1 }], timing)
          else cell.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-h * 0.5 * direction}px)`, opacity: 0 }], timing)
        }
      }
      cells.push([cell, play])
    }
    if (!cells.length) return this.rest()
    ink.replaceChildren(...cells.map(([cell]) => cell))
    for (const [, play] of cells) play()
    // A timer, not onfinish: a page in the background may never finish an animation.
    this.timer = setTimeout(this.rest, ROLL_MS + 5 * STAGGER_MS + 30)
  }

  render() {
    return (
      <span ref={this.box} className="roll">
        <span ref={this.text} className="roll-text">{String(this.props.children)}</span>
        <span ref={this.ink} aria-hidden="true" className="roll-ink" />
      </span>
    )
  }
}
