import { Outlet, useLocation } from 'react-router-dom'
import { ListChecks, RefreshCw } from 'lucide-react'
import { HomeTabs, PaneContext } from '../../components'
import { DesktopTopBar } from '../profile/DesktopTopBar'
import { ArchiveList } from '../kameti-archive/ArchiveScreen'
import { AddKametiLink, EmptyHome, HomeList, JoinLink, useDashboard } from './DashboardScreen'
import type { ShellContext } from '../kameti-shared/useKameti'

/**
 * Desktop Home (Figma "Wide screens" D-01, D-03, D-09): top bar, Kameti list on the left,
 * the open Kameti's screen on the right. The mobile screens render unchanged inside the right pane.
 */
export default function DesktopHome({ context }: { context: ShellContext }) {
  const home = useDashboard()
  const { pathname } = useLocation()
  const archive = pathname.startsWith('/archive')
  const nothingOpen = archive || pathname === '/dashboard'

  return (
    <div className="flex min-h-dvh flex-col">
      <DesktopTopBar />
      {nothingOpen && <h1 className="sr-only">{archive ? 'Archive' : 'Home'}</h1>}
      {home.empty && pathname === '/dashboard' ? (
        <main className="flex flex-1 items-center justify-center px-10 pb-18">
          <EmptyHome className="w-full max-w-[440px] rounded-2xl border border-dashed border-border-cool bg-card p-6" />
        </main>
      ) : (
        <main className="mx-auto flex w-full max-w-[1200px] flex-1 items-start gap-6 px-10 pt-2 pb-10">
          <aside aria-label="Your Kametis" className="flex w-[400px] shrink-0 flex-col gap-4">
            {(home.hasFinished || archive) && <HomeTabs />}
            {archive ? (
              <ArchiveList />
            ) : (
              <>
                <div className="flex gap-3">
                  <JoinLink className="flex-1" />
                  <AddKametiLink className="flex-1" />
                </div>
                <HomeList home={home} />
              </>
            )}
          </aside>
          <div className="min-w-0 flex-1">
            {nothingOpen ? (
              <Hint archive={archive} />
            ) : (
              <PaneContext.Provider value>
                <Outlet context={context} />
              </PaneContext.Provider>
            )}
          </div>
        </main>
      )}
    </div>
  )
}

function Hint({ archive }: { archive: boolean }) {
  const Icon = archive ? RefreshCw : ListChecks
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border-cool p-8 text-center">
      <Icon className="size-8 text-primary" />
      <h2 className="text-xl font-bold text-ink">{archive ? 'Finished Kametis' : 'Pick a Kameti'}</h2>
      <p className="max-w-[340px] text-base text-ink-muted">
        {archive ? 'Tap the repeat button to start a new Kameti with the same settings.' : 'Choose one from the list to see its payments and members.'}
      </p>
    </div>
  )
}
