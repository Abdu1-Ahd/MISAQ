import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, signOut, type User } from 'firebase/auth'
import { firebaseApp } from './firebaseApp'
import { toAppError } from '../errors/errorMapping'
import { useEmulator } from '../config/env'

export const auth = firebaseApp ? getAuth(firebaseApp) : undefined
if (auth && useEmulator) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
export const googleProvider = new GoogleAuthProvider()

// Emulator only (the flag is rejected in production builds): the auth emulator accepts a
// fake Google credential, so tests can sign in as any email without a popup.
if (auth && useEmulator) {
  ;(window as unknown as Record<string, unknown>).__emulatorSignIn = (email: string, name: string) =>
    signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name })))
}

export const observeAuth = (listener: (user: User | null) => void): (() => void) =>
  auth ? onAuthStateChanged(auth, listener) : () => undefined

export async function signIn(): Promise<void> {
  if (!auth) throw new Error('Firebase is not configured')
  try {
    await signInWithPopup(auth, googleProvider)
  } catch (error) {
    throw toAppError(error)
  }
}

export async function signOutUser(): Promise<void> {
  if (!auth) return
  try {
    await signOut(auth)
  } catch (error) {
    throw toAppError(error)
  }
}
