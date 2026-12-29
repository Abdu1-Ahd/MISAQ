import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { LoadingState } from '../components'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useSyncStore } from '../core/sync/syncStore'
import type { ShellContext } from '../features/kameti-shared/useKameti'
import { PwaUpdateToast } from './PwaUpdateToast'
import { SyncFailedBanner } from './SyncFailedBanner'

/** App-wide shell. Each screen draws itself (Figma); the shell hands connectivity/sync state down. */
export function AppShell() {
  const online = useOnlineStatus()
  const pendingCount = useSyncStore((state) => state.pendingCount)
  const failedCount = useSyncStore((state) => state.failedCount)

  return (
    <>
      <div className="sticky top-0 z-40">
        {!online && (
          <p role="status" data-row className="animate-enter bg-amber-light px-4 py-1.5 text-center text-sm font-semibold text-amber-dark">
            Offline. Changes are saved and will sync later.
          </p>
        )}
        <SyncFailedBanner online={online} />
      </div>
      <Suspense fallback={<LoadingState />}>
        <Outlet context={{ online, pendingCount, failedCount } satisfies ShellContext} />
      </Suspense>
      <PwaUpdateToast />
    </>
  )
}
