import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button, Card, useToast } from '../components'

/**
 * Update flow (plan WP-8): the new service worker waits until the user accepts,
 * so an update can never silently strand an old Dexie schema or destroy queued writes.
 */
export function PwaUpdateToast() {
  const { needRefresh, offlineReady, updateServiceWorker } = useRegisterSW()
  const showToast = useToast()
  const [updateReady, setUpdateReady] = needRefresh
  const [isOfflineReady] = offlineReady

  useEffect(() => {
    if (isOfflineReady && !updateReady) showToast({ message: 'App ready to work offline', tone: 'success' })
  }, [isOfflineReady, updateReady, showToast])

  if (!updateReady) return null
  return (
    <div data-row className="animate-rise fixed inset-x-0 bottom-20 z-50 flex justify-center px-4">
      <Card variant="tinted" className="flex items-center justify-between gap-3 shadow-overlay">
        <p className="text-sm font-semibold text-on-primary-container">Update available</p>
        <div className="flex gap-1">
          <Button variant="ghost" onClick={() => setUpdateReady(false)}>
            Later
          </Button>
          <Button variant="secondary" onClick={() => updateServiceWorker(true)}>
            Reload
          </Button>
        </div>
      </Card>
    </div>
  )
}
