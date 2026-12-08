import { useEffect, type PropsWithChildren } from 'react'
import { env } from '../core/config/env'
import { useAuthStore } from '../features/auth/authStore'
import { runMigrations } from '../core/db/migrations'
import { startSyncLoop } from '../core/sync/syncEngine'
import type { SyncProcessor } from '../core/sync/sync.types'

// Lazy import keeps the whole Firebase SDK out of the initial shell chunk.
const syncProcessor: SyncProcessor = (operation) =>
  import('../core/firebase/kametiActions').then((module) => module.processFirebaseOperation(operation))

export function Providers({ children }: PropsWithChildren) {
  const setStatus = useAuthStore((state) => state.setStatus)
  const setProfileReady = useAuthStore((state) => state.setProfileReady)

  useEffect(() => {
    void runMigrations().then(() => {
      // Written against the raw env value so the build drops the demo data outside mock mode.
      if (import.meta.env.VITE_MOCK_MODE !== 'false') void import('../core/mock/seed').then(({ seedMockData }) => seedMockData())
    })
  }, [])

  useEffect(() => {
    if (env.VITE_MOCK_MODE === 'true') {
      setStatus('signed-in', 'mock-user')
      // No back end in mock mode: acknowledge queued writes so the UI shows "Synced".
      return startSyncLoop(async () => undefined)
    }
    const stopSync = startSyncLoop(syncProcessor)
    let unsubscribe: (() => void) | undefined
    let stopPull: (() => void) | undefined
    let cancelled = false
    void Promise.all([import('../core/firebase/auth'), import('../core/firebase/remoteSync')]).then(([{ observeAuth }, remote]) => {
      if (cancelled) return
      unsubscribe = observeAuth(async (user) => {
        stopPull?.()
        stopPull = undefined
        // Before anything reads or sends local data.
        if (user) await (await import('../core/repository/authService')).claimDevice(user.uid)
        if (cancelled) return
        setStatus(user ? 'signed-in' : 'signed-out', user?.uid ?? null)
        if (!user) return
        // Look the profile up before RouteGuard decides on onboarding; offline falls back to the local copy.
        void remote.pullProfile(user.uid).catch(() => undefined).finally(() => setProfileReady(true))
        stopPull = remote.startRemoteSync(user.uid)
      })
    })
    return () => {
      cancelled = true
      unsubscribe?.()
      stopPull?.()
      stopSync()
    }
  }, [setStatus, setProfileReady])

  return <>{children}</>
}
