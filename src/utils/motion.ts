// One set of timings for everything that moves by script. index.css uses the same figures.

export const SMALL_MS = 200
export const SHEET_MS = 400
export const ROLL_MS = 700

/** Quick away, soft landing: things that travel. */
export const EASE = 'cubic-bezier(0.3, 0.8, 0.3, 1)'
/** Slow, fast, slow: numbers, and one thing becoming another. */
export const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)'

/** False with "reduce motion" on, and where the browser cannot animate. */
export const canMove = () => typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
