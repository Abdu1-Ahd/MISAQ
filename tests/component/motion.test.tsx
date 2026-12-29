import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { arc, play, retarget, snapshot } from '../../src/components/circle/motion'

const orbit = { x: 100, y: 100, w: 200, h: 100 }
const flown: Keyframe[][] = []

/** A screen with one box per face, placed by its `data-at="x,y"`. */
function screenOf(scope: string, inner: string) {
  document.body.innerHTML = `<main data-circle="${scope}">${inner}</main>`
}
const face = (id: string, x: number, y: number) => `<span data-face="${id}" data-at="${x},${y}"></span>`

beforeEach(() => {
  flown.length = 0
  vi.stubGlobal('CSS', { escape: (value: string) => value })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x, y] = (this.getAttribute('data-at') ?? '0,0').split(',').map(Number)
    return { left: x! - 20, top: y! - 20, width: 40, height: 40 } as DOMRect
  })
  Element.prototype.animate = vi.fn((frames) => (flown.push(frames as Keyframe[]), { cancel() {} }) as unknown as Animation)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  delete (Element.prototype as { animate?: unknown }).animate
  document.body.innerHTML = ''
})

describe('motion', () => {
  it('follows the curve, the shorter way round', () => {
    // Right of the circle to the top: up through the upper right, never through the bottom.
    const points = arc({ x: 200, y: 100 }, { x: 100, y: 50 }, orbit)
    const middle = points[6]!
    expect(middle.x).toBeCloseTo(100 + Math.SQRT1_2 * 100)
    expect(middle.y).toBeCloseTo(100 - Math.SQRT1_2 * 50)
    expect(points.every((point) => point.y <= 100.001)).toBe(true)
  })

  it('moves a face from its old place, and one that was behind "+N" out of the bubble', () => {
    screenOf('k1', `${face('ali', 50, 50)}<span data-more data-at="300,60"></span>`)
    snapshot()
    screenOf('k1', face('ali', 150, 50) + face('sara', 90, 200))
    expect(play()).toBe(true)
    expect(flown.map((frames) => frames[0]!.transform)).toEqual(['translate(-100px, 0px) scale(1)', 'translate(210px, -140px) scale(1)'])
  })

  it('aims a flying face again when its place moves under it', () => {
    const setKeyframes = vi.fn()
    Element.prototype.animate = vi.fn(() => ({ cancel() {}, effect: { setKeyframes } }) as unknown as Animation)
    screenOf('k1', face('ali', 50, 50))
    snapshot()
    screenOf('k1', face('ali', 150, 50))
    play()
    retarget()
    expect(setKeyframes).not.toHaveBeenCalled()
    document.querySelector('main [data-face]')!.setAttribute('data-at', '150,10')
    retarget()
    const frames = setKeyframes.mock.lastCall![0] as Keyframe[]
    expect(frames.at(-1)!.transform).toBe('translate(0px, -40px) scale(1)')
    expect(frames[0]!.transform).toBe('translate(-100px, 0px) scale(1)')
  })

  it('leaves a face to its row when both only shift a little', () => {
    screenOf('k1', `<ul><li data-row>${face('ali', 50, 50)}</li></ul>`)
    snapshot()
    const ali = document.querySelector('[data-face]')!
    ali.setAttribute('data-at', '50,110')
    expect(play()).toBe(false)
    ali.setAttribute('data-at', '50,400')
    expect(play()).toBe(true)
  })

  it('does nothing between two Kametis, or without a recent tap', () => {
    vi.useFakeTimers()
    screenOf('k1', face('ali', 50, 50))
    snapshot()
    screenOf('k2', face('ali', 150, 50))
    expect(play()).toBe(false)
    screenOf('k1', face('ali', 150, 50))
    vi.advanceTimersByTime(1500)
    expect(play()).toBe(false)
    expect(flown).toHaveLength(0)
  })

  it('only fades when the phone asks for reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    screenOf('k1', face('ali', 50, 50))
    snapshot()
    screenOf('k1', face('ali', 150, 50))
    play()
    expect(flown).toEqual([[{ opacity: 0 }, { opacity: 1 }]])
  })

  it('leaves the screen as it is where the browser cannot animate', () => {
    delete (Element.prototype as { animate?: unknown }).animate
    screenOf('k1', face('ali', 50, 50))
    snapshot()
    screenOf('k1', face('ali', 150, 50))
    play()
    expect(document.querySelector<HTMLElement>('[data-face]')!.style.visibility).toBe('')
  })
})
