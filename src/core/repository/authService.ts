// Features reach Firebase Auth only through here (dependency rule: no core/firebase imports outside core).
// Lazy imports keep the Firebase SDK out of the first paint.
import { isMockMode } from '../config/env'
import { database } from '../db/database'
import { isComplete } from '../engine/kametiEngine'
import { exclusively } from '../sync/syncEngine'
import { AppError } from '../errors/AppError'
import { ANSWERED_KEY, OWNER_KEY } from './deviceOwner'
import type { UserId } from '../../types/common'


export async function signIn(): Promise<void> {
  const { signIn } = await import('../firebase/auth')
  await signIn()
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  await (await import('../firebase/auth')).signInWithEmail(email, password)
}

export async function signUpWithEmail(email: string, password: string): Promise<void> {
  await (await import('../firebase/auth')).signUpWithEmail(email, password)
}

export async function resetPassword(email: string): Promise<void> {
  if (isMockMode) return
  await (await import('../firebase/auth')).resetPassword(email)
}

export async function usesPassword(): Promise<boolean> {
  return !isMockMode && (await import('../firebase/auth')).usesPassword()
}

/** Reads the server's copy of the profile into this phone. Throws if it cannot be read. */
export async function refreshProfile(uid: string): Promise<void> {
  if (!isMockMode) await (await import('../firebase/remoteSync')).pullProfile(uid)
}

/** The person last signed in here, while their copy is still on the phone. */
export const lastProfile = async () => {
  const owner = localStorage.getItem(OWNER_KEY)
  return owner ? database.users.get(owner as UserId) : undefined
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
  await Promise.all([database.kametis.clear(), database.periods.clear(), database.users.clear(), database.syncOperations.clear(), database.contacts.clear()])
  globalThis.localStorage?.removeItem?.(ANSWERED_KEY)
}

/** A session can end without Sign out; if someone else then signs in here, nothing of the last person's stays or gets sent. */
export async function claimDevice(uid: string): Promise<void> {
  const owner = localStorage.getItem(OWNER_KEY)
  if (owner && owner !== uid) await clearLocalData()
  localStorage.setItem(OWNER_KEY, uid)
}

/** What the server holds for this person, read fresh. */
const serverKametis = async (uid: string) => (isMockMode ? [] : (await import('../firebase/account')).myKametis(uid))

/** Why this account cannot be deleted right now, or null. */
export async function accountBlocker(uid: string): Promise<string | null> {
  if (!isMockMode && !navigator.onLine) return 'Connect to the internet to delete your account.'
  // An unsent change could write the profile back afterwards.
  if (await unsentCount()) return 'Some changes are not saved online yet. Wait until they are, then try again.'
  // This phone and the server: either may know of a Kameti the other does not.
  const local = (await database.kametis.toArray()).filter((kameti) => kameti.managerId === uid || kameti.memberIds.some((member) => member === uid))
  const known = [...local.map((kameti) => ({ deleted: kameti.deleted, kameti })), ...(await serverKametis(uid))]
  const now = new Date()
  // One that cannot be read counts as unfinished.
  return known.some(({ deleted, kameti }) => !deleted && !(kameti && isComplete(kameti, now)))
    ? 'You manage or belong to a Kameti that has not finished. You can delete your account once it has, or once you are no longer in it.'
    : null
}

/**
 * Sign in again, then documents, then the sign-in itself, then this phone's copy. A failure part-way keeps the sign-in
 * and the local data, so it can be tried again. Past Kameti records are not touched: they keep the name.
 */
export async function deleteAccount(uid: string, password?: string): Promise<void> {
  if (!isMockMode) await (await import('../firebase/auth')).reauthenticate(password)
  // Holds the sync lock, so nothing is being sent while this runs.
  await exclusively(async () => {
    const blocker = await accountBlocker(uid)
    if (blocker) throw new AppError('validation', blocker)
    if (!isMockMode) {
      const { removeMyDocuments } = await import('../firebase/account')
      await removeMyDocuments(uid, (await serverKametis(uid)).map((entry) => entry.id))
      await (await import('../firebase/auth')).deleteSignIn()
    }
    await clearLocalData()
  })
}
