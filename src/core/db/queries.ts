import { liveQuery } from 'dexie'

// The only sanctioned Dexie re-export — repositories observe through this, keeping
// the "only core/db touches Dexie" rule intact (plan §4).
export { liveQuery }
