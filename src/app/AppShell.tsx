import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { LoadingState } from '../components'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useSyncStore } from '../core/sync/syncStore'
import type { ShellContext } from '../features/kameti-shared/useKameti'
import { PwaUpdateToast } from './PwaUpdateToast'
import { SyncFailedBanner } from './SyncFailedBanner'

/** The screens' sticky app bars sit below the banners instead of under them. */
function trackBannerHeight(banner: HTMLDivElement | null) {
  if (!banner || typeof ResizeObserver === 'undefined') return
  const root = document.documentElement.style
  const observer = new ResizeObserver(() => root.setProperty('--banner-h', `${banner.offsetHeight}px`))
  observer.observe(banner)
  return () => {
    observer.disconnect()
    root.removeProperty('--banner-h')
  }
}

/** App-wide shell. Each screen draws its own app bar (Figma); the shell hands connectivity/sync state down. */
export function AppShell() {
  const online = useOnlineStatus()
  const pendingCount = useSyncStore((state) => state.pendingCount)
  const failedCount = useSyncStore((state) => state.failedCount)

  return (
    <>
      <div ref={trackBannerHeight} className="sticky top-0 z-40">
        {!online && (
          <p role="status" className="bg-amber-light px-4 py-1.5 text-center text-sm font-semibold text-amber-dark">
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
