import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { usePull } from '../../hooks/usePull'
import { useSlidingDialog } from '../../hooks/useSlidingDialog'

export interface BottomSheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/** Modal bottom sheet (DESIGN.md Level 2 overlay): 24px top curves. Native <dialog> gives the focus trap and Esc. */
export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  const { ref, shown } = useSlidingDialog(open, children)
  const { handlers } = usePull(
    (handle) => handle.closest('dialog'),
    (dy) => Math.max(0, dy),
    (dy) => {
      if (dy < 80) return false
      onClose()
      return true
    },
  )

  if (!open && !shown) return null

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
        {/* Drag down to put it away. The close button does the same for everyone else. */}
        <div aria-hidden data-pull {...handlers} className="-mt-4 flex h-7 w-full touch-none items-center justify-center">
          <span className="h-1.5 w-12 rounded-full bg-border-cool" />
        </div>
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
        {shown}
      </div>
    </dialog>
  )
}
