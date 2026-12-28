// The server side of Delete my account.
import { collection, doc, getDocsFromServer, query, where, writeBatch } from 'firebase/firestore'
import { kametiConverter } from './converters'
import { firestore } from './firestore'
import { toAppError } from '../errors/errorMapping'
import { AppError } from '../errors/AppError'
import type { Kameti } from '../../types/kameti'

const requireFirestore = () => {
  if (!firestore) throw new AppError('configuration', 'Firebase is not configured.')
  return firestore
}

/** Every Kameti the server says this person runs or is in. `kameti` is missing when the record cannot be read. */
export async function myKametis(uid: string): Promise<{ id: string; deleted: boolean; kameti?: Kameti }[]> {
  const kametis = collection(requireFirestore(), 'kametis')
  try {
    const results = await Promise.all([where('managerId', '==', uid), where('memberIds', 'array-contains', uid)].map((filter) => getDocsFromServer(query(kametis, filter))))
    const found = new Map(results.flatMap((result) => result.docs).map((entry) => [entry.id, entry]))
    return [...found.values()].map((entry) => {
      const deleted = entry.data().deleted === true
      try {
        return { id: entry.id, deleted, kameti: kametiConverter.fromFirestore({ data: () => ({ ...entry.data(), id: entry.id }) }) }
      } catch {
        return { id: entry.id, deleted }
      }
    })
  } catch (error) {
    throw toAppError(error)
  }
}

/**
 * The documents that are this person's own: the profile, and the join record and number in each Kameti they are in.
 * ponytail: a join record left by a link opened and never joined stays, as nothing can list those; it holds a token and a time.
 */
export async function removeMyDocuments(uid: string, kametiIds: string[]): Promise<void> {
  const db = requireFirestore()
  try {
    // A batch takes 500 writes, two for each Kameti; the profile goes in the last one.
    for (let start = 0; start <= kametiIds.length; start += 249) {
      const batch = writeBatch(db)
      for (const id of kametiIds.slice(start, start + 249)) {
        batch.delete(doc(db, 'kametis', id, 'joins', uid))
        batch.delete(doc(db, 'kametis', id, 'contacts', uid))
      }
      if (start + 249 > kametiIds.length) batch.delete(doc(db, 'users', uid))
      await batch.commit()
    }
  } catch (error) {
    throw toAppError(error)
  }
}
