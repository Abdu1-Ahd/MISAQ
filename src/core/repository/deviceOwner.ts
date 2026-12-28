// Kept apart from authService so the route guard doesn't pull the Kameti logic into the first load.
export const OWNER_KEY = 'misaq-owner'
/** Whose Kametis the server has answered about on this phone: after that, an empty Home really is empty. */
export const ANSWERED_KEY = 'misaq-answered'

/** Someone has signed in on this phone before. */
export const hasSignedInBefore = (): boolean => globalThis.localStorage?.getItem(OWNER_KEY) != null
