import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { LoadingState } from '../components'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useSyncStore } from '../core/sync/syncStore'
import type { ShellContext } from '../features/kameti-shared/useKameti'
import { PwaUpdateToast } from './PwaUpdateToast'

/** App-wide shell. Each screen draws its own app bar (Figma); the shell hands connectivity/sync state down. */
export function AppShell() {
  const online = useOnlineStatus()
  const pendingCount = useSyncStore((state) => state.pendingCount)

  return (
    <>
      {!online && (
        <p role="status" className="sticky top-0 z-40 bg-amber-light px-4 py-1.5 text-center text-sm font-semibold text-amber-dark">
          Offline. Changes are saved and will sync later.
        </p>
      )}
      <Suspense fallback={<LoadingState />}>
        <Outlet context={{ online, pendingCount } satisfies ShellContext} />
      </Suspense>
      <PwaUpdateToast />
    </>
  )
}
