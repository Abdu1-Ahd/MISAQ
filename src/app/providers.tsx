import { useEffect, useState, type PropsWithChildren } from 'react'
import { env } from '../core/config/env'
import { useAuthStore } from '../features/auth/authStore'
import { runMigrations } from '../core/db/migrations'
import { isSending, startSyncLoop } from '../core/sync/syncEngine'
import type { SyncProcessor } from '../core/sync/sync.types'

// Lazy import keeps the whole Firebase SDK out of the initial shell chunk.
const syncProcessor: SyncProcessor = (operation) =>
  import('../core/firebase/kametiActions').then((module) => module.processFirebaseOperation(operation))

export function Providers({ children }: PropsWithChildren) {
  const setStatus = useAuthStore((state) => state.setStatus)
  const setProfileReady = useAuthStore((state) => state.setProfileReady)

  // A file that did not download, or a phone that refuses storage: thrown to the error boundary, which offers Try again.
  const [failure, setFailure] = useState<unknown>()

  useEffect(() => {
    void runMigrations()
      .then(() => {
        // Written against the raw env value so the build drops the demo data outside mock mode.
        if (import.meta.env.VITE_MOCK_MODE !== 'false') void import('../core/mock/seed').then(({ seedMockData }) => seedMockData())
      })
      .catch(setFailure)
  }, [])

  useEffect(() => {
    if (env.VITE_MOCK_MODE === 'true') {
      setStatus('signed-in', 'mock-user')
      // No back end in mock mode: acknowledge queued writes so the UI shows "Synced".
      return startSyncLoop(async () => undefined)
    }
    // The queue is only sent once a user is known: without one the Rules refuse it, which is not retried.
    let stopSync: (() => void) | undefined
    let syncUid: string | undefined
    let latest = 0
    const endSync = () => {
      stopSync?.()
      stopSync = syncUid = undefined
    }
    let unsubscribe: (() => void) | undefined
    let stopPull: (() => void) | undefined
    let cancelled = false
    void Promise.all([import('../core/firebase/auth'), import('../core/firebase/remoteSync')]).then(([{ observeAuth }, remote]) => {
      if (cancelled) return
      unsubscribe = observeAuth(async (user) => {
        const turn = ++latest
        stopPull?.()
        stopPull = undefined
        // Signed out or switched from another tab while this one is mid-send: only a fresh page lets go of the queue.
        if (syncUid && user?.uid !== syncUid && isSending() && !useAuthStore.getState().signingOut) window.location.replace('/sign-in')
        if (user?.uid !== syncUid) endSync()
        // Before anything reads or sends local data.
        const account = user ? await import('../core/repository/authService') : undefined
        try {
          if (user) await account!.claimDevice(user.uid)
        } catch (error) {
          return setFailure(error)
        }
        // A newer report may have arrived meanwhile.
        if (cancelled || turn !== latest) return
        setStatus(user ? 'signed-in' : 'signed-out', user?.uid ?? null)
        if (!user) return
        syncUid = user.uid
        stopSync ??= startSyncLoop(syncProcessor)
        // Look the profile up before RouteGuard decides on onboarding; offline falls back to the local copy.
        void remote.pullProfile(user.uid).catch(() => undefined).finally(() => setProfileReady(true))
        // A finished profile already on this phone opens the app now; a slow signal must not hold it back.
        void account!.lastProfile().then((profile) => {
          if (turn === latest && profile?.id === user.uid && profile.onboardingComplete) setProfileReady(true)
        })
        stopPull = remote.startRemoteSync(user.uid)
      })
    }).catch(setFailure)
    return () => {
      cancelled = true
      unsubscribe?.()
      stopPull?.()
      endSync()
    }
  }, [setStatus, setProfileReady])

  if (failure) throw failure
  return <>{children}</>
}
