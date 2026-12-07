import { Outlet, useParams } from 'react-router-dom'
import { Users } from 'lucide-react'
import { PaneContext } from '../../components'
import { DesktopTopBar } from '../profile/DesktopTopBar'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import JoinCodeScreen from './JoinCodeScreen'

/** /join and /join/:id. Phones: one screen at a time. Desktop (Figma D-04): code entry beside the invite preview. */
export default function JoinLayout() {
  const { id } = useParams()
  const desktop = useIsDesktop()
  if (!desktop) return <Outlet />
  return (
    <div className="flex min-h-dvh flex-col">
      <DesktopTopBar back={id ? '/join' : '/dashboard'} />
      <PaneContext.Provider value>
        <main className="mx-auto grid w-full max-w-[1000px] grid-cols-2 items-start gap-6 px-10 pt-2 pb-10">
          <JoinCodeScreen />
          {id ? (
            <Outlet />
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border-cool p-8 text-center">
              <Users className="size-8 text-primary" />
              <h2 className="text-xl font-bold text-ink">Invite preview</h2>
              <p className="max-w-[340px] text-base text-ink-muted">Scan or paste an invite to see the Kameti here before you join.</p>
            </div>
          )}
        </main>
      </PaneContext.Provider>
    </div>
  )
}
