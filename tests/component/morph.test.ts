import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { morph, noteScreen } from '../../src/components/circle/morph'

/** A screen whose elements are placed by their `data-at="x,y"`. */
const screenOf = (inner: string) => (document.body.innerHTML = `<main>${inner}</main>`)
const thing = (key: string, x: number, y: number) => `<span data-morph="${key}" data-at="${x},${y}"></span>`
const travelling = () => [...document.querySelectorAll<HTMLElement>('[data-morph-flight]')].map((node) => node.dataset.morphFlight)

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x, y] = (this.getAttribute('data-at') ?? '0,0').split(',').map(Number)
    return { left: x!, top: y!, width: 40, height: 40 } as DOMRect
  })
  Element.prototype.animate = vi.fn(() => ({ cancel() {} }) as unknown as Animation)
})

afterEach(() => {
  vi.restoreAllMocks()
  delete (Element.prototype as { animate?: unknown }).animate
  document.body.innerHTML = ''
})

describe('morph', () => {
  it('flies only what both screens have', () => {
    screenOf(thing('mark', 10, 10) + thing('status:a', 10, 100))
    noteScreen()
    screenOf(thing('mark', 100, 200) + thing('status:b', 10, 100))
    expect(morph(true)).toBe(true)
    // The old one fading out and the new one fading in.
    expect(travelling()).toEqual(['mark', 'mark'])
    expect(document.querySelector<HTMLElement>('main [data-morph="mark"]')!.style.opacity).toBe('0')
  })

  it('takes the one tapped when a key is there twice', () => {
    screenOf(`${thing('mark', 10, 10)}<button>${thing('mark', 10, 300)}</button>`)
    noteScreen({ target: document.querySelector('button') } as unknown as Event)
    screenOf(thing('mark', 100, 100))
    morph(true)
    expect(document.querySelector<HTMLElement>('[data-morph-flight]')!.style.top).toBe('300px')
  })

  it('does nothing without a tap', () => {
    screenOf(thing('mark', 10, 10))
    expect(morph(true)).toBe(false)
  })

  it('keeps a person to their own Kameti', () => {
    const kameti = (id: string, x: number) => (document.body.innerHTML = `<main data-circle="${id}">${thing('person:ali', x, 10)}</main>`)
    kameti('k1', 10)
    noteScreen()
    kameti('k2', 100)
    morph(true)
    expect(travelling()).toEqual([])
    noteScreen()
    kameti('k2', 200)
    morph(true)
    expect(travelling().length).toBeGreaterThan(0)
  })
})
