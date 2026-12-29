import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Roll } from '../../src/components/ui/Roll'
import { rollSteps, wheel } from '../../src/components/ui/rollDiff'

describe('rollSteps', () => {
  it('pairs digits by place from the right, and keeps the ones that did not change', () => {
    const { steps, direction } = rollSteps('9/10', '10/10')
    expect(direction).toBe(1)
    expect(steps).toEqual([{ from: 0, to: 1, turn: 1 }, { to: 0 }, { from: 3, to: 4 }, { from: 2, to: 3 }, { from: 1, to: 2 }])
  })

  it('carries a number across a new comma', () => {
    const { steps } = rollSteps('99,000', '1,00,000')
    expect(steps.filter((step) => step.turn).map((step) => [step.from, step.to])).toEqual([[1, 3], [0, 2]])
    expect(steps.filter((step) => step.from === undefined).map((step) => step.to)).toEqual([1, 0])
  })

  it('turns down when the number falls', () => {
    expect(rollSteps('Invite 3', 'Invite 2').direction).toBe(-1)
  })

  it('swaps words for a number outright', () => {
    const { steps } = rollSteps('16 days', 'Now')
    expect(steps.every((step) => step.from === undefined || step.to === undefined)).toBe(true)
    expect(steps.filter((step) => step.to !== undefined)).toHaveLength(3)
  })

  it('counts a wheel past nine and past zero', () => {
    expect(wheel('8', '1', 1)).toEqual(['8', '9', '0', '1'])
    expect(wheel('1', '8', -1)).toEqual(['1', '0', '9', '8'])
  })
})

describe('Roll', () => {
  const box = (left: number, width: number) => ({ left, x: left, top: 0, y: 0, width, height: 20, right: left + width, bottom: 20, toJSON: () => ({}) }) as DOMRect
  const overlay = () => document.querySelectorAll('.roll-ink > i').length
  const rangeRect = Range.prototype.getBoundingClientRect

  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(box(0, 100))
    Range.prototype.getBoundingClientRect = function () {
      return box(this.startOffset * 10, 10)
    }
    Element.prototype.animate = vi.fn(() => ({}) as Animation)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    Range.prototype.getBoundingClientRect = rangeRect
    delete (Element.prototype as Partial<Element>).animate
  })

  it('keeps the new value as its only real text while it rolls, then clears the overlay', () => {
    const view = render(<Roll>9</Roll>)
    view.rerender(<Roll>10</Roll>)
    expect(view.container.textContent).toBe('10')
    expect(screen.getByText('10')).toHaveClass('roll-text')
    expect(overlay()).toBe(2)
    vi.advanceTimersByTime(1000)
    expect(overlay()).toBe(0)
    expect(view.container.firstElementChild).not.toHaveClass('roll-rolling')
  })

  it('takes a second change in its stride', () => {
    const view = render(<Roll>7</Roll>)
    view.rerender(<Roll>8</Roll>)
    vi.advanceTimersByTime(100)
    view.rerender(<Roll>9</Roll>)
    expect(view.container.textContent).toBe('9')
    expect(overlay()).toBe(1)
    vi.advanceTimersByTime(1000)
    expect(overlay()).toBe(0)
  })

  it('rolls from what it said the last time it was on screen', () => {
    render(<Roll id="seen">8</Roll>).unmount()
    render(<Roll id="seen">9</Roll>)
    expect(overlay()).toBe(1)
  })

  it('just changes with reduced motion, or where nothing can animate', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const view = render(<Roll>1</Roll>)
    view.rerender(<Roll>2</Roll>)
    expect(overlay()).toBe(0)
    vi.unstubAllGlobals()
    delete (Element.prototype as Partial<Element>).animate
    view.rerender(<Roll>3</Roll>)
    expect(overlay()).toBe(0)
    expect(view.container.textContent).toBe('3')
  })
})
