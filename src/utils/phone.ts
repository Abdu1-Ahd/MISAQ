/** Whatever was typed, pasted or auto-filled (dashes, spaces, +92) → the 03XXXXXXXXX form. */
export const toLocalMobile = (input: string): string => input.replace(/\D/g, '').replace(/^(00)?920?/, '0').slice(0, 11)

export const mobileError = (phone: string): string | undefined => (/^03\d{9}$/.test(phone) ? undefined : 'Enter an 11-digit mobile number, e.g. 03001234567.')
