import { createContext, useContext, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, Archive, Home, User, Volume2, X } from 'lucide-react'
import wordmark from '../../assets/wordmark.webp'
import { cn } from '../../utils/cn'

export interface ScreenProps {
  /** App-bar title; omit for a bar with only the back arrow. */
  title?: ReactNode
  /** Path the back arrow goes to. Omit to hide it. */
  back?: string
  /** Back handler when the back arrow isn't a plain link (multi-step flows). */
  onBack?: () => void
  /** Replaces the back arrow icon (e.g. X on Edit). */
  backIcon?: ReactNode
  /** Right-side app-bar icons. */
  actions?: ReactNode
  /** Replaces the default back/title bar (e.g. Home's wordmark bar). */
  header?: ReactNode
  /** Pinned to the bottom: primary/secondary actions. */
  footer?: ReactNode
  /** Desktop pane only: section tabs under the title (Kameti Payments / Members / History / Edit). */
  tabs?: ReactNode
  className?: string
  children?: ReactNode
}

/** True inside the desktop detail pane (Figma "Wide screens" D-01..D-08): no back arrow, nothing pinned. */
export const PaneContext = createContext(false)
export const usePane = () => useContext(PaneContext)

/** Figma screen frame: 56px app bar, scrolling content, bottom-pinned actions. In the desktop pane it becomes a card. */
export function Screen({ title, back, onBack, backIcon, actions, header, footer, tabs, className, children }: ScreenProps) {
  const pane = usePane()
  const showBack = !pane
  // The desktop layout already has its own <main>.
  const Body = pane ? 'div' : 'main'
  // Only real text makes a heading; step dots or an empty bar do not.
  const Title = typeof title === 'string' && title ? 'h1' : 'div'
  // In the desktop pane, "back" to Home or the Kameti hub means closing the pane; deeper steps keep a back arrow.
  const paneExit = pane && back ? (/\/(dashboard|manager|contributor)$/.test(back) ? 'close' : 'back') : undefined
  return (
    <div className={cn('flex w-full flex-col', pane ? 'rounded-2xl border border-border-subtle bg-card' : 'mx-auto min-h-dvh max-w-(--app-col)')}>
      {header ?? (
        <header className={cn('flex items-center gap-2', pane ? 'h-16 px-4' : 'sticky top-(--banner-h,0px) z-30 h-14 bg-canvas px-2')}>
          {paneExit === 'back' && (
            <Link to={back!} aria-label="Back" className="touch-target inline-flex items-center justify-center rounded-full text-ink hover:bg-mint-subtle">
              <ArrowLeft className="size-6" />
            </Link>
          )}
          {showBack && back && (
            <Link to={back} aria-label="Back" className="touch-target inline-flex items-center justify-center rounded-full text-ink hover:bg-mint-subtle">
              {backIcon ?? <ArrowLeft className="size-6" />}
            </Link>
          )}
          {showBack && onBack && (
            <BarButton label="Back" onClick={onBack}>
              {backIcon ?? <ArrowLeft />}
            </BarButton>
          )}
          <Title className={cn('min-w-0 flex-1 font-bold text-ink', typeof title === 'string' && 'line-clamp-2 leading-tight wrap-anywhere', pane ? 'text-2xl font-extrabold' : 'text-lg', !pane && !back && !onBack && 'pl-2')}>{title}</Title>
          {(actions || paneExit === 'close') && (
            <div className="flex items-center">
              {actions}
              {paneExit === 'close' && (
                <Link to="/dashboard" aria-label="Close" className="touch-target inline-flex items-center justify-center rounded-full text-ink-muted hover:bg-mint-subtle hover:text-ink">
                  <X className="size-6" />
                </Link>
              )}
            </div>
          )}
        </header>
      )}
      {pane && tabs}
      <Body className={cn('flex flex-1 flex-col gap-4 px-4 pb-4', pane && tabs ? 'pt-4' : 'pt-2', className)}>{children}</Body>
      {footer &&
        (pane ? (
          <footer className="flex flex-col gap-1 px-4 pb-4">{footer}</footer>
        ) : (
          <footer className="sticky bottom-0 z-30 flex flex-col gap-1 bg-canvas px-4 pt-2" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}>
            {footer}
          </footer>
        ))}
    </div>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return <img src={wordmark} alt="MISAQ امانت" className={cn('h-7 w-auto', className)} />
}

/** S-03 / S-14 header: wordmark, profile button, Home | Archive segmented tabs. */
/** Home|Archive tabs only appear once there is something in the archive. */
export function HomeHeader({ showTabs = false }: { showTabs?: boolean }) {
  return (
    <header className="flex flex-col gap-4 px-4 pt-3 pb-2">
      <div className="flex items-center justify-between">
        <Wordmark />
        <ProfileLink />
      </div>
      {showTabs && <HomeTabs />}
    </header>
  )
}

export function ProfileLink() {
  return (
    <Link to="/profile" aria-label="Profile" className="touch-target inline-flex items-center justify-center rounded-full bg-mint-subtle text-primary">
      <User className="size-5" />
    </Link>
  )
}

/** Home | Archive pills. Home stays selected on any non-archive page (the desktop list pane sits beside Kameti pages). */
export function HomeTabs() {
  const archive = useLocation().pathname.startsWith('/archive')
  const tab = (active: boolean) =>
    cn(
      'touch-target flex flex-1 items-center justify-center gap-2 rounded-full border-[1.5px] text-base font-semibold',
      active ? 'border-primary bg-primary text-on-primary' : 'border-border-cool bg-card text-primary',
    )
  return (
    <nav aria-label="Primary navigation" className="flex gap-2">
      <Link to="/dashboard" className={tab(!archive)} aria-current={archive ? undefined : 'page'}>
        <Home className="size-5" /> Home
      </Link>
      <Link to="/archive" className={tab(archive)} aria-current={archive ? 'page' : undefined}>
        <Archive className="size-5" /> Archive
      </Link>
    </nav>
  )
}

/** Read-aloud button (Figma speaker icon) — native speech synthesis, hidden where unsupported. */
export function SpeakButton({ text }: { text: string }) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  return (
    <BarButton
      label="Read aloud"
      onClick={() => {
        window.speechSynthesis.cancel()
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(text))
      }}
    >
      <Volume2 />
    </BarButton>
  )
}

/** Round 48px icon button for app-bar actions. */
export function BarButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="touch-target inline-flex items-center justify-center rounded-full text-ink hover:bg-mint-subtle [&>svg]:size-6">
      {children}
    </button>
  )
}
