import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export interface BottomSheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/** Modal bottom sheet (DESIGN.md Level 2 overlay): 24px top curves. Native <dialog> gives the focus trap and Esc. */
export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null)

  // Depends on `open` only, so a parent re-render never moves the focus.
  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    ref.current?.showModal?.()
    return () => previouslyFocused?.focus()
  }, [open])

  if (!open) return null

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // The dialog has no padding, so a click on the element itself is a click on the backdrop. Esc does the same (onCancel).
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="mx-auto mt-auto mb-0 max-h-[85vh] w-full max-w-(--app-col) overflow-y-auto rounded-t-sheet bg-card p-0 shadow-overlay backdrop:bg-ink/40"
    >
      <div className="p-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="touch-target inline-flex items-center justify-center rounded-md px-2 text-ink-muted hover:bg-primary-container"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
