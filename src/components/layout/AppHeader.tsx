import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { OfflinePill } from '../feedback/OfflineBanner'

/** App header bar: wordmark, offline status pill. */
export function AppHeader() {
  const online = useOnlineStatus()

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-[480px] items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-md bg-primary text-base font-extrabold text-white">
            م
          </span>
          <span className="text-sm font-extrabold tracking-tight text-ink">MISAQ</span>
        </div>
        <div className="flex items-center gap-2">
          <OfflinePill online={online} className="hidden sm:inline-flex" />
        </div>
      </div>
    </header>
  )
}
