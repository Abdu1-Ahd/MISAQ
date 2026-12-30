import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { cn } from '../../utils/cn'
import { Roll } from '../ui/Roll'

/**
 * Every screen: the circle, and the sheet with the words and buttons. On a phone the sheet is
 * at the bottom; on a computer it is on the right. `socket` is the person on the sheet's edge.
 */
export function CircleScreen({ title, titleKey, view, footerKey = 'action', subtitle, back, onBack, actions, circle, socket, circleClassName, footer, top, scope, loading, children }: {
  title?: string
  /** What the title names, so it travels to the same name on another screen. */
  titleKey?: string
  /** Another way of showing the same screen: changing it moves like changing screens. */
  view?: string
  /** What the footer is, so it only travels to one of its own kind. */
  footerKey?: string
  subtitle?: string
  back?: string
  /** For a back that is a step, not an address. */
  onBack?: () => void
  /** Top-right buttons (edit, more). */
  actions?: ReactNode
  circle: ReactNode
  socket?: ReactNode
  /** Sizes the circle's side, for screens whose sheet is tall. */
  circleClassName?: string
  /** Buttons that stay in sight: the bottom on a phone, the top of the sheet on a computer. */
  footer?: ReactNode
  /** A computer sheet that starts at the top, for lists and tabs that must not jump. */
  top?: boolean
  /** Whose faces these are (a Kameti): motion only follows people within one. */
  scope?: string
  /** A screen that is only waiting: nothing glides to it. */
  loading?: boolean
  children: ReactNode
}) {
  return (
    <main data-circle={scope} data-view={view} data-loading={loading || undefined} className="min-h-dvh overflow-clip bg-primary text-on-primary lg:flex lg:h-dvh lg:overflow-clip">
      <div className="mx-auto flex min-h-dvh w-full max-w-(--app-col) flex-col lg:contents">
        <div className={cn('relative flex flex-1 flex-col lg:min-w-0', circleClassName ?? 'min-h-72')}>
          {(back || onBack || actions) && (
            <div className="relative z-10 flex justify-between px-2 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
              {back ? (
                <Link to={back} aria-label="Back" className="touch-target flex items-center justify-center rounded-full">
                  <ArrowLeft className="size-6" />
                </Link>
              ) : onBack ? (
                <button type="button" onClick={onBack} aria-label="Back" className="touch-target flex items-center justify-center rounded-full">
                  <ArrowLeft className="size-6" />
                </button>
              ) : (
                <span />
              )}
              <div className="flex">{actions}</div>
            </div>
          )}
          {title && (
            <div className="animate-rise relative z-10 px-4">
              <h1 data-morph={titleKey} className="text-2xl font-extrabold wrap-anywhere">{title}</h1>
              {subtitle && <p className="text-base text-on-primary-soft"><Roll>{subtitle}</Roll></p>}
            </div>
          )}
          {circle}
        </div>
        <section data-sheet className={cn('relative flex flex-col rounded-t-sheet bg-card text-ink max-lg:after:absolute max-lg:after:inset-x-0 max-lg:after:top-full max-lg:after:h-screen max-lg:after:bg-card lg:w-[min(35rem,45%)] lg:rounded-l-sheet lg:rounded-tr-none', circleClassName?.includes('flex-none') && 'max-lg:flex-1')}>
          {socket && (
            <div data-flow className="absolute top-0 left-1/2 flex size-21 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-card lg:top-[55%] lg:left-0 lg:size-28">
              {socket}
            </div>
          )}
          <div
            data-sheet-body
            className={cn(
              'flex min-h-0 flex-col gap-2 px-4 lg:mx-auto lg:w-full lg:max-w-md lg:overflow-y-auto lg:px-16 lg:py-6',
              socket ? 'pt-13' : 'pt-6',
              // A computer's tabs stay put; fading them on every switch would read as a blink.
              top ? 'lg:flex-1 lg:pt-6' : 'animate-enter lg:my-auto',
              !footer && 'pb-[calc(env(safe-area-inset-bottom)+1rem)]',
            )}
          >
            {children}
          </div>
          {footer && <div data-part data-flow data-morph={footerKey} className={cn('sticky bottom-0 mt-auto flex gap-3 rounded-t-none bg-card px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+1rem)] lg:static lg:order-first lg:mt-0 lg:justify-end lg:px-10 lg:pt-6 lg:pb-0', !top && 'animate-enter')}>{footer}</div>}
        </section>
      </div>
    </main>
  )
}
