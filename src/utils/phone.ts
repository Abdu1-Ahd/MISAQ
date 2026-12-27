/** Whatever was typed, pasted or auto-filled (dashes, spaces, +92) → the 03XXXXXXXXX form. */
export const toLocalMobile = (input: string): string => input.replace(/\D/g, '').replace(/^(00)?920?/, '0').slice(0, 11)

export const mobileError = (phone: string): string | undefined => (/^03\d{9}$/.test(phone) ? undefined : 'Enter an 11-digit mobile number, e.g. 03001234567.')

/** The part after a shown +92 → 3XXXXXXXXX, from however it was typed or pasted. */
export const toNationalMobile = (input: string): string => toLocalMobile(input).replace(/^0/, '')
