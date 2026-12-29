import { onLocalWrite } from '../db/onLocalWrite'

/**
 * What a screen last read from this phone, so going back to it draws at once instead of
 * flashing the loading screen. Any write empties it: a screen must never act on old data.
 */
export const lastSeen = new Map<string, unknown>()

onLocalWrite(() => lastSeen.clear())
