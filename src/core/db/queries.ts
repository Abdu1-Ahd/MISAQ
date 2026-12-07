import { liveQuery } from 'dexie'
import { database } from './database'
import type { Period } from '../../types/kameti'

// The only sanctioned Dexie re-export — repositories observe through this, keeping
// the "only core/db touches Dexie" rule intact (plan §4).
export { liveQuery }

export async function getCurrentPeriodRecord(kametiId: string): Promise<Period | undefined> {
  const periods = await database.periods.where('kametiId').equals(kametiId).sortBy('periodIndex')
  return periods.at(-1)
}
