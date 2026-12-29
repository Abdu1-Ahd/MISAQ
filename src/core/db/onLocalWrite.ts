import Dexie from 'dexie'

/** Calls back after any write to the local database, from this tab or another. */
export const onLocalWrite = (changed: () => void): void => Dexie.on('storagemutated', changed)
