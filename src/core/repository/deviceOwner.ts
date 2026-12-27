// Kept apart from authService so the route guard doesn't pull the Kameti logic into the first load.
export const OWNER_KEY = 'misaq-owner'

/** Someone has signed in on this phone before. */
export const hasSignedInBefore = (): boolean => globalThis.localStorage?.getItem(OWNER_KEY) != null
