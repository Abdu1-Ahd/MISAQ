// Short invite codes that can be read out over the phone: "K7MP-4RTX".
/** 32 characters, so a random byte picks each one evenly. No I, O, 0 or 1: they are misread. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const newInviteCode = (): string => [...crypto.getRandomValues(new Uint8Array(8))].map((byte) => ALPHABET[byte & 31]).join('')

export const isShortCode = (token: string): boolean => token.length === 8 && [...token].every((char) => ALPHABET.includes(char))

export const formatInviteCode = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`
