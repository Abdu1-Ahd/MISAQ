import { useState } from 'react'
import { ConfirmDialog } from '../components'
import { discardFailed, retryFailed } from '../core/sync/syncEngine'
import { useSyncStore } from '../core/sync/syncStore'

/** Shown on every screen while a change was refused or ran out of retries, so it is never lost silently. */
export function SyncFailedBanner({ online }: { online: boolean }) {
  const failed = useSyncStore((state) => state.failedCount)
  const reason = useSyncStore((state) => state.failedReason)
  const [confirming, setConfirming] = useState(false)
  if (!failed) return null
  const action = 'min-h-11 px-2 font-bold underline disabled:opacity-50'
  return (
    <>
      <div role="alert" data-row className="animate-enter flex flex-wrap items-center justify-center gap-x-3 bg-danger-light px-4 text-sm font-semibold text-danger-dark">
        <span>{reason ?? `${failed === 1 ? '1 change' : `${failed} changes`} not synced`}</span>
        <button type="button" className={action} disabled={!online} onClick={() => void retryFailed()}>
          Try again
        </button>
        <button type="button" className={action} disabled={!online} onClick={() => setConfirming(true)}>
          Discard
        </button>
      </div>
      {/* Outside the banner so it does not inherit the banner's type styles or alert role. */}
      <ConfirmDialog
        open={confirming}
        title="Discard changes?"
        message="Changes that did not sync will be lost."
        confirmLabel="Discard"
        danger
        onConfirm={() => {
          setConfirming(false)
          void discardFailed()
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  )
}
