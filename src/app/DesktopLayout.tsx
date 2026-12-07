import { Suspense, lazy } from 'react'
import { Outlet, useOutletContext } from 'react-router-dom'
import { LoadingState } from '../components'
import { useIsDesktop } from '../hooks/useIsDesktop'
import type { ShellContext } from '../features/kameti-shared/useKameti'

// Desktop chrome loads only on wide screens, so phones keep the same initial bundle.
const DesktopHome = lazy(() => import('../features/dashboard/DesktopHome'))

/** Home, Archive and Kameti routes. Phones: the screen alone. Desktop (≥1024px): list + detail panes (Figma D-01..D-09). */
export function DesktopLayout() {
  const context = useOutletContext<ShellContext>()
  const desktop = useIsDesktop()
  if (!desktop) return <Outlet context={context} />
  return (
    <Suspense fallback={<LoadingState />}>
      <DesktopHome context={context} />
    </Suspense>
  )
}
