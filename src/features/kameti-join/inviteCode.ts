/** Pulls the Kameti id out of a pasted invite link, a scanned QR value, or a bare code. */
export function parseInviteCode(input: string): string | null {
  const text = input.trim()
  if (!text) return null
  const fromLink = /\/join\/([A-Za-z0-9_-]+)/.exec(text)?.[1]
  const code = fromLink ?? text
  return /^[A-Za-z0-9_-]{4,64}$/.test(code) ? code : null
}
