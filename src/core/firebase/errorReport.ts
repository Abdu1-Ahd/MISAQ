import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { auth } from './auth'
import { firestore } from './firestore'

export const signedIn = (): boolean => Boolean(auth?.currentUser && firestore)

export async function writeErrorReport(report: { message: string; stack: string; path: string; version: string }): Promise<void> {
  if (firestore) await addDoc(collection(firestore, 'errors'), { ...report, createdAt: serverTimestamp() })
}
