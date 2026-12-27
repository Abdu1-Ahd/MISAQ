import { useEffect, useId, useRef } from 'react'
import { Button } from '../ui/Button'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  /** Say what will happen and whether it can be undone. */
  message: string
  confirmLabel: string
  cancelLabel?: string
  /** Red button for destructive actions (delete, remove). */
  danger?: boolean
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Centered confirmation (Figma "Dialog"). Native <dialog> gives the focus trap, Esc and backdrop. */
export function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel = 'Cancel', danger, loading, onConfirm, onCancel }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const messageId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal?.()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby={open ? messageId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      // A sheet from the bottom on phones (Figma "Remove", "Delete"), a centred card on computers.
      className="mx-auto mt-auto mb-0 w-full max-w-(--app-col) rounded-t-sheet bg-card p-6 text-center shadow-overlay backdrop:bg-ink/60 lg:m-auto lg:max-w-sm lg:rounded-sheet"
    >
      {open && (
        <>
          <h2 id="confirm-title" className="text-xl font-bold text-ink">{title}</h2>
          <p id={messageId} className="mt-1 text-base text-ink-muted">{message}</p>
          {/* Cancel is first in the page, so a stray Enter does not confirm; drawn below the main button. */}
          <div className="mt-5 flex flex-col-reverse gap-2">
            <Button variant="ghost" onClick={onCancel} disabled={loading} className="w-full">
              {cancelLabel}
            </Button>
            <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm} className="w-full">
              {confirmLabel}
            </Button>
          </div>
        </>
      )}
    </dialog>
  )
}
