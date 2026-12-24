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
      className="m-auto w-[calc(100%-3rem)] max-w-sm rounded-2xl bg-card p-5 shadow-overlay backdrop:bg-ink/80"
    >
      {open && (
        <>
          <h2 id="confirm-title" className="text-lg font-bold text-ink">{title}</h2>
          <p id={messageId} className="mt-1 text-base text-ink-muted">{message}</p>
          <div className="mt-5 flex gap-3">
            <Button variant="secondary-outline" onClick={onCancel} disabled={loading} className="flex-1">
              {cancelLabel}
            </Button>
            <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm} className="flex-1">
              {confirmLabel}
            </Button>
          </div>
        </>
      )}
    </dialog>
  )
}
