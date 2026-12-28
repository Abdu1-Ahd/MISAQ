// Phone numbers shared inside a Kameti: kametis/{id}/contacts/{uid}.
import { collection, doc, getDocFromServer, getDocsFromServer, serverTimestamp, setDoc, waitForPendingWrites } from 'firebase/firestore'
import { firestore } from './firestore'
import { AppError } from '../errors/AppError'
import type { Contact } from '../db/database'

const requireFirestore = () => {
  if (!firestore) throw new AppError('configuration', 'Firebase is not configured.')
  return firestore
}

const contactDoc = (kametiId: string, uid: string) => doc(requireFirestore(), 'kametis', kametiId, 'contacts', uid)

export const saveContact = (kametiId: string, uid: string, phone: string) => setDoc(contactDoc(kametiId, uid), { phone, updatedAt: serverTimestamp() })

/** Adds the number where there is none yet; answers with the one now stored. */
export async function addContact(kametiId: string, uid: string, phone: string): Promise<string> {
  // The rules look the Kameti up on the server, so one just made here has to arrive there first.
  await waitForPendingWrites(requireFirestore())
  const stored = (await getDocFromServer(contactDoc(kametiId, uid))).data()?.phone
  if (typeof stored === 'string') return stored
  await saveContact(kametiId, uid, phone)
  return phone
}

export async function fetchContacts(kametiId: string): Promise<Contact[]> {
  const snapshot = await getDocsFromServer(collection(requireFirestore(), 'kametis', kametiId, 'contacts'))
  return snapshot.docs.flatMap((entry) => {
    const { phone } = entry.data()
    return typeof phone === 'string' ? [{ kametiId, uid: entry.id, phone }] : []
  })
}
