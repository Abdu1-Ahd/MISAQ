import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { firebaseApp } from './firebaseApp'
import { useEmulator } from '../config/env'

export const firestore = firebaseApp ? getFirestore(firebaseApp) : undefined
if (firestore && useEmulator) connectFirestoreEmulator(firestore, '127.0.0.1', 8080)
