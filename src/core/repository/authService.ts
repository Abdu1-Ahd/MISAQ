// Features reach Firebase Auth only through here (dependency rule: no core/firebase imports outside core).
// Lazy imports keep the Firebase SDK out of the first paint.
import { isMockMode } from '../config/env'
import { database } from '../db/database'
import { AppError } from '../errors/AppError'

const OWNER_KEY = 'misaq-owner'

export async function signIn(): Promise<void> {
  const { signIn } = await import('../firebase/auth')
  await signIn()
}

export async function signOut(): Promise<void> {
  const { signOutUser } = await import('../firebase/auth')
  await signOutUser()
  await clearLocalData()
}

export async function currentEmail(): Promise<string> {
  if (isMockMode) return 'demo@example.com'
  const email = (await import('../firebase/auth')).auth?.currentUser?.email
  if (!email) throw new AppError('permission-denied', 'Sign in again to continue.')
  return email
}

/** Changes made on this phone that the server has not accepted yet. */
export const unsentCount = (): Promise<number> => database.syncOperations.where('status').notEqual('synced').count()

/** Drops this device's copy of the data, unsent changes included — the Profile screen warns about those first. */
export async function clearLocalData(): Promise<void> {
  await Promise.all([database.kametis.clear(), database.periods.clear(), database.users.clear(), database.syncOperations.clear()])
}

/** A session can end without Sign out; if someone else then signs in here, nothing of the last person's stays or gets sent. */
export async function claimDevice(uid: string): Promise<void> {
  const owner = localStorage.getItem(OWNER_KEY)
  if (owner && owner !== uid) await clearLocalData()
  localStorage.setItem(OWNER_KEY, uid)
}
