import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { cn } from '../../utils/cn'

type ToastTone = 'success' | 'error' | 'info'

export interface ToastOptions {
  message: string
  tone?: ToastTone
  /** e.g. { label: 'Undo', onClick } — easy reversal (Golden Rule 6). */
  action?: { label: string; onClick: () => void }
}

interface ToastItem extends Omit<Required<ToastOptions>, 'action'>, Pick<ToastOptions, 'action'> {
  id: number
}

type ShowToast = (options: ToastOptions) => void

const ToastContext = createContext<ShowToast>(() => {
  throw new Error('useToast must be used inside <ToastProvider>')
})

const toneClasses: Record<ToastTone, string> = {
  success: 'bg-success-dark text-white',
  error: 'bg-danger-dark text-white',
  info: 'bg-ink text-white',
}

const AUTO_DISMISS_MS = 4_000
/** Longer when there is something to tap. */
const WITH_ACTION_MS = 8_000

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(0)

  const showToast = useCallback<ShowToast>((options) => {
    const id = nextId.current++
    // One at a time: the newest replaces whatever is showing.
    setToasts([{ id, tone: options.tone ?? 'info', message: options.message, action: options.action }])
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), options.action ? WITH_ACTION_MS : AUTO_DISMISS_MS)
  }, [])

  const value = useMemo(() => showToast, [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            data-row
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={cn('animate-rise pointer-events-auto max-w-[480px] rounded-field px-4 py-3 text-base font-semibold shadow-overlay', toneClasses[toast.tone])}
          >
            <div className="flex items-center justify-between gap-3">
              {/* A tap puts it away: it can sit over a button. */}
              <button type="button" className="-my-3 min-h-12 min-w-0 py-3 text-left" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}>
                {toast.message}
              </button>
              {toast.action && (
                <button
                  type="button"
                  className="touch-target -my-2 rounded-md px-2 font-extrabold underline"
                  onClick={() => {
                    toast.action?.onClick()
                    setToasts((current) => current.filter((item) => item.id !== toast.id))
                  }}
                >
                  {toast.action.label}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components -- hook and provider are one API surface
export function useToast(): ShowToast {
  return useContext(ToastContext)
}
