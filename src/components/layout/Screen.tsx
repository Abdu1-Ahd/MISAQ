import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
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
  className?: string
  children?: ReactNode
}

/** Figma screen frame: 56px app bar, scrolling content, bottom-pinned actions. */
export function Screen({ title, back, onBack, backIcon, actions, header, footer, className, children }: ScreenProps) {
  // Only real text makes a heading; step dots or an empty bar do not.
  const Title = typeof title === 'string' && title ? 'h1' : 'div'
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--app-col) flex-col">
      {header ?? (
        <header className="sticky top-(--banner-h,0px) z-30 flex h-14 items-center gap-2 bg-canvas px-2">
          {back && (
            <Link to={back} aria-label="Back" className="touch-target inline-flex items-center justify-center rounded-full text-ink hover:bg-mint-subtle">
              {backIcon ?? <ArrowLeft className="size-6" />}
            </Link>
          )}
          {onBack && (
            <BarButton label="Back" onClick={onBack}>
              {backIcon ?? <ArrowLeft />}
            </BarButton>
          )}
          <Title className={cn('min-w-0 flex-1 text-lg font-bold text-ink', typeof title === 'string' && 'line-clamp-2 leading-tight wrap-anywhere', !back && !onBack && 'pl-2')}>{title}</Title>
          {actions && <div className="flex items-center">{actions}</div>}
        </header>
      )}
      <main className={cn('flex flex-1 flex-col gap-4 px-4 pt-2 pb-4', className)}>{children}</main>
      {footer && (
        <footer className="sticky bottom-0 z-30 flex flex-col gap-1 bg-canvas px-4 pt-2" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}>
          {footer}
        </footer>
      )}
    </div>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return <img src={wordmark} alt="MISAQ امانت" className={cn('h-7 w-auto', className)} />
}

/** Round 48px icon button for app-bar actions. */
export function BarButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="touch-target inline-flex items-center justify-center rounded-full hover:bg-mint-border/30 [&>svg]:size-6">
      {children}
    </button>
  )
}
