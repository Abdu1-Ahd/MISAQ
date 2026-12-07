import { describe, expect, it } from 'vitest'
import { parseInviteCode } from '../../src/features/kameti-join/inviteCode'

describe('parseInviteCode', () => {
  const id = '28ff5a3e-6217-4da8-ace4-64850ea17b39'
  it('reads the id from a link, a link with extras, or a bare code', () => {
    expect(parseInviteCode(`https://misaq.app/join/${id}`)).toBe(id)
    expect(parseInviteCode(`Join my Kameti: https://misaq.app/join/${id}?x=1`)).toBe(id)
    expect(parseInviteCode(`  ${id} `)).toBe(id)
  })
  it('rejects empty or malformed input', () => {
    expect(parseInviteCode('')).toBeNull()
    expect(parseInviteCode('hello world')).toBeNull()
    expect(parseInviteCode('ab')).toBeNull()
  })
})
