// Numbers are read from this phone; the server is asked when a person is looked up.
import { database, type Contact } from '../db/database'
import { liveQuery } from '../db/queries'
import { isMockMode } from '../config/env'

export const contactRepository = {
  observe: (kametiId: string) => liveQuery<Contact[]>(() => database.contacts.where('kametiId').equals(kametiId).toArray()),
  /** Offline or refused: what the phone holds stays. */
  refresh: async (kametiId: string): Promise<void> => {
    if (isMockMode) return
    try {
      const contacts = await (await import('../firebase/contacts')).fetchContacts(kametiId)
      await database.transaction('rw', database.contacts, async () => {
        await database.contacts.where('kametiId').equals(kametiId).delete()
        await database.contacts.bulkPut(contacts)
      })
    } catch (error) {
      console.warn(`Numbers for ${kametiId} not refreshed`, error)
    }
  },
}
