import { describe, expect, it } from 'vitest'
import { parseInviteCode } from '../../src/features/kameti-join/inviteCode'
import { formatInviteCode, newInviteCode } from '../../src/utils/inviteCode'

describe('parseInviteCode', () => {
  const id = '28ff5a3e-6217-4da8-ace4-64850ea17b39'
  it('reads the id from a link, a link with extras, or a bare code', () => {
    expect(parseInviteCode(`https://misaq.app/join/${id}`)).toBe(id)
    expect(parseInviteCode(`Join my Kameti: https://misaq.app/join/${id}?x=1`)).toBe(id)
    expect(parseInviteCode(`  ${id} `)).toBe(id)
  })
  it('tidies a short code typed any way, and leaves long ones alone', () => {
    for (const typed of ['K7MP4RTX', 'k7mp-4rtx', ' K7MP 4RTX ', 'https://misaq.app/join/k7mp4rtx']) expect(parseInviteCode(typed)).toBe('K7MP4RTX')
    expect(parseInviteCode('mock-gulshan-family')).toBe('mock-gulshan-family')
  })
  it('makes 8-character codes without look-alikes', () => {
    const codes = Array.from({ length: 200 }, newInviteCode)
    for (const code of codes) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)
    expect(new Set(codes).size).toBe(200)
    expect(formatInviteCode('K7MP4RTX')).toBe('K7MP-4RTX')
  })
  it('rejects empty or malformed input', () => {
    expect(parseInviteCode('')).toBeNull()
    expect(parseInviteCode('hello world')).toBeNull()
    expect(parseInviteCode('ab')).toBeNull()
  })
})
