import { Suspense, lazy } from 'react'
import { Outlet, useOutletContext } from 'react-router-dom'
import { LoadingState, PaneContext } from '../components'
import { useIsDesktop } from '../hooks/useIsDesktop'
import type { ShellContext } from '../features/kameti-shared/useKameti'

// Desktop chrome loads only on wide screens, so phones keep the same initial bundle.
const DesktopTopBar = lazy(() => import('../features/profile/DesktopTopBar').then((module) => ({ default: module.DesktopTopBar })))

/** The older Kameti screens. Phones: the screen alone. Desktop (≥1024px): the screen under a top bar. */
export function DesktopLayout() {
  const context = useOutletContext<ShellContext>()
  const desktop = useIsDesktop()
  if (!desktop) return <Outlet context={context} />
  return (
    <Suspense fallback={<LoadingState />}>
      <DesktopTopBar />
      <main className="mx-auto w-full max-w-3xl px-10 pt-2 pb-10">
        <PaneContext.Provider value>
          <Outlet context={context} />
        </PaneContext.Provider>
      </main>
    </Suspense>
  )
}
