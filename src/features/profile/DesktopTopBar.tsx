import { useRef } from 'react'
import { User } from 'lucide-react'
import { Wordmark } from '../../components'
import { ProfilePanel } from './ProfileScreen'

/** Desktop top bar: wordmark + profile button. The profile opens as a native popover panel (Figma D-10): click outside or Esc closes it. */
export function DesktopTopBar() {
  const panel = useRef<HTMLDivElement>(null)
  return (
    <header className="flex h-18 items-center justify-between px-10">
      <Wordmark />
      <button type="button" popoverTarget="profile-panel" aria-label="Profile" className="touch-target inline-flex items-center justify-center rounded-full bg-mint-subtle text-primary">
        <User className="size-5" />
      </button>
      <div
        ref={panel}
        id="profile-panel"
        popover="auto"
        aria-label="Profile"
        className="inset-auto top-16 right-10 m-0 w-[380px] rounded-2xl border border-border-subtle bg-card p-6 shadow-xl backdrop:bg-ink/20"
      >
        <ProfilePanel onSaved={() => panel.current?.hidePopover()} />
      </div>
    </header>
  )
}
