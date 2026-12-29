// Which characters of a new text come from which characters of the old one.
// Numbers pair by place from the right (units with units); words pair when they are the same word.
// Places are counted in characters (`Array.from`), not UTF-16 units.

export interface Step {
  from?: number
  to?: number
  /** A digit that changed at its place: its wheel turns up (1) or down (-1). */
  turn?: 1 | -1
}

interface Token {
  at: number
  chars: string[]
  number: boolean
}

const isDigit = (char: string | undefined) => char !== undefined && char >= '0' && char <= '9'
const isSpace = (char: string) => /\s/.test(char)

function tokens(chars: string[]): Token[] {
  const found: Token[] = []
  for (let at = 0; at < chars.length; ) {
    if (isSpace(chars[at]!)) {
      at += 1
      continue
    }
    const number = isDigit(chars[at])
    let end = at + 1
    // A comma belongs to a number only between digits: "1,00,000".
    if (number) while (isDigit(chars[end]) || (chars[end] === ',' && isDigit(chars[end + 1]))) end += 1
    else while (end < chars.length && !isSpace(chars[end]!) && !isDigit(chars[end])) end += 1
    found.push({ at, chars: chars.slice(at, end), number })
    at = end
  }
  return found
}

const valueOf = (token: Token) => Number(token.chars.join('').replaceAll(',', ''))

/** The longest run of words both texts keep, in order. */
function sameWords(old: Token[], next: Token[]): [number, number][] {
  const text = (token: Token) => token.chars.join('')
  const length = Array.from({ length: old.length + 1 }, () => Array<number>(next.length + 1).fill(0))
  for (let i = old.length - 1; i >= 0; i -= 1) {
    for (let j = next.length - 1; j >= 0; j -= 1) {
      length[i]![j] = text(old[i]!) === text(next[j]!) ? length[i + 1]![j + 1]! + 1 : Math.max(length[i + 1]![j]!, length[i]![j + 1]!)
    }
  }
  const pairs: [number, number][] = []
  for (let i = 0, j = 0; i < old.length && j < next.length; ) {
    if (text(old[i]!) === text(next[j]!)) pairs.push([i++, j++])
    else if (length[i + 1]![j]! >= length[i]![j + 1]!) i += 1
    else j += 1
  }
  return pairs
}

export function rollSteps(from: string, to: string): { steps: Step[]; direction: 1 | -1 } {
  const old = tokens(Array.from(from))
  const next = tokens(Array.from(to))
  const oldNumbers = old.filter((token) => token.number)
  const nextNumbers = next.filter((token) => token.number)
  const oldWords = old.filter((token) => !token.number)
  const nextWords = next.filter((token) => !token.number)
  const steps: Step[] = []
  let direction: 1 | -1 | undefined
  const leave = (token: Token) => token.chars.forEach((_, index) => steps.push({ from: token.at + index }))
  const enter = (token: Token) => token.chars.forEach((_, index) => steps.push({ to: token.at + index }))

  const paired = Math.min(oldNumbers.length, nextNumbers.length)
  for (let n = 0; n < paired; n += 1) {
    const a = oldNumbers[n]!
    const b = nextNumbers[n]!
    const turn = valueOf(b) >= valueOf(a) ? 1 : -1
    if (valueOf(a) !== valueOf(b)) direction ??= turn
    for (let back = 1; back <= Math.max(a.chars.length, b.chars.length); back += 1) {
      const i = a.chars.length - back
      const j = b.chars.length - back
      const was = a.chars[i]
      const now = b.chars[j]
      if (was !== undefined && was === now) steps.push({ from: a.at + i, to: b.at + j })
      else if (isDigit(was) && isDigit(now)) steps.push({ from: a.at + i, to: b.at + j, turn })
      else {
        if (was !== undefined) steps.push({ from: a.at + i })
        if (now !== undefined) steps.push({ to: b.at + j })
      }
    }
  }
  oldNumbers.slice(paired).forEach(leave)
  nextNumbers.slice(paired).forEach(enter)

  const kept = sameWords(oldWords, nextWords)
  for (const [i, j] of kept) {
    oldWords[i]!.chars.forEach((_, index) => steps.push({ from: oldWords[i]!.at + index, to: nextWords[j]!.at + index }))
  }
  oldWords.filter((_, i) => !kept.some(([k]) => k === i)).forEach(leave)
  nextWords.filter((_, j) => !kept.some(([, k]) => k === j)).forEach(enter)

  return { steps, direction: direction ?? 1 }
}

/** The digits a wheel passes, from one to the other. */
export function wheel(from: string, to: string, turn: 1 | -1): string[] {
  const passed = [from]
  for (let digit = Number(from); String(digit) !== to && passed.length <= 10; ) {
    digit = (digit + turn + 10) % 10
    passed.push(String(digit))
  }
  return passed
}
