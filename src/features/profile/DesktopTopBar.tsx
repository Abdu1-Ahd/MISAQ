import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, User, X } from 'lucide-react'
import { Wordmark } from '../../components'
import { ProfilePanel } from './ProfileScreen'

const round = 'touch-target inline-flex items-center justify-center rounded-full'

/**
 * Desktop top bar: optional back arrow, wordmark (links Home), profile button.
 * The profile opens as a native popover panel (Figma D-10): Esc, click outside or the X closes it.
 */
export function DesktopTopBar({ back }: { back?: string }) {
  const panel = useRef<HTMLDivElement>(null)
  return (
    <header className="flex h-18 items-center gap-2 px-10">
      {back && (
        <Link to={back} aria-label="Back" className={`${round} -ml-3 text-ink hover:bg-mint-subtle`}>
          <ArrowLeft className="size-6" />
        </Link>
      )}
      <Link to="/dashboard" aria-label="Home" className="flex-1">
        <Wordmark />
      </Link>
      <button type="button" popoverTarget="profile-panel" aria-label="Profile" className={`${round} bg-mint-subtle text-primary`}>
        <User className="size-5" />
      </button>
      <div
        ref={panel}
        id="profile-panel"
        popover="auto"
        role="dialog"
        aria-label="Profile"
        className="inset-auto top-16 right-10 m-0 w-[380px] rounded-2xl border border-border-subtle bg-card p-6 shadow-xl backdrop:bg-ink/20"
      >
        <button type="button" popoverTarget="profile-panel" popoverTargetAction="hide" aria-label="Close profile" className={`${round} absolute top-3 right-3 text-ink-muted hover:bg-mint-subtle hover:text-ink`}>
          <X className="size-5" />
        </button>
        <ProfilePanel onSaved={() => panel.current?.hidePopover()} />
      </div>
    </header>
  )
}
