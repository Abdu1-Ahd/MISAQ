import { isShortCode } from '../../utils/inviteCode'

/** Pulls the invite code out of a pasted link, a scanned QR value, or a typed code. */
export function parseInviteCode(input: string): string | null {
  const text = input.trim()
  if (!text) return null
  const fromLink = /\/join\/([A-Za-z0-9_-]+)/.exec(text)?.[1]
  const code = fromLink ?? text
  // A short code is often typed in small letters, with a space or a dash. Older ones stay exactly as written.
  const short = code.replace(/[\s-]/g, '').toUpperCase()
  if (isShortCode(short)) return short
  return /^[A-Za-z0-9_-]{4,64}$/.test(code) ? code : null
}
