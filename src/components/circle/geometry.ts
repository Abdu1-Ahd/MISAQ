// Where each bubble sits (Figma "Design System → The circle"). The front place belongs to the
// person on the sheet's edge, so only the others are laid out here: nearest the sheet is largest.

export const PHONE_BUBBLES = 8
export const WIDE_BUBBLES = 14

export interface Slot {
  /** -1 to 1 across the orbit, left to right. */
  x: number
  /** -1 to 1 down the orbit, top to bottom. */
  y: number
  size: number
  opacity: number
}

export interface CircleLayout {
  /** One per person shown, in order round the circle. */
  slots: Slot[]
  /** The "+N" bubble, at the far side, when not everyone fits. */
  more?: Slot & { count: number; at: number }
}

export function circleLayout(others: number, wide = false): CircleLayout {
  const max = wide ? WIDE_BUBBLES : PHONE_BUBBLES
  const overflow = others > max - 1
  const bubbles = overflow ? max : others + 1
  const places = Array.from({ length: bubbles - 1 }, (_, index) => {
    const angle = ((index + 1) / bubbles) * 2 * Math.PI
    const depth = (Math.cos(angle) + 1) / 2
    return {
      // Front is the bottom on a phone, the right on a computer (where the sheet is).
      x: wide ? Math.cos(angle) : Math.sin(angle),
      y: wide ? Math.sin(angle) : Math.cos(angle),
      size: Math.round(wide ? 42 + 36.5 * depth : 29 + 38.6 * depth),
      opacity: 0.74 + 0.26 * depth,
    }
  })
  if (!overflow) return { slots: places }
  const at = max / 2 - 1
  const far = places[at]!
  return {
    slots: places.filter((_, index) => index !== at),
    more: { ...far, size: wide ? 44 : 38, opacity: 1, count: others - (max - 2), at },
  }
}
