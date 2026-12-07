// Features reach Firebase Auth only through here (dependency rule: no core/firebase imports outside core).
// Lazy imports keep the Firebase SDK out of the first paint.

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
  const { auth } = await import('../firebase/auth')
  return auth?.currentUser?.email ?? 'unknown@example.com'
}

/** Drops this device's copy of the data on sign-out (shared phones) — unless writes are still waiting to sync. */
export async function clearLocalData(): Promise<void> {
  const { database } = await import('../db/database')
  const pending = await database.syncOperations.where('status').anyOf('queued', 'syncing').count()
  if (pending > 0) return
  await Promise.all([database.kametis.clear(), database.periods.clear(), database.users.clear(), database.syncOperations.clear()])
}
