import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { useAuthStore } from '../auth/authStore'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { isFinished } from '../kameti-shared/useKameti'
import { HomeHeader, Screen, Skeleton } from '../../components'
import type { Kameti } from '../../types/kameti'
import type { UserId } from '../../types/common'

/** S-14 Archive: finished Kametis; tap to see the record, or the repeat icon to start again with the same people. */
export default function ArchiveScreen() {
  return (
    <Screen header={<HomeHeader showTabs />}>
      <h1 className="sr-only">Archive</h1>
      <ArchiveList />
    </Screen>
  )
}

/** Finished Kameti cards (mobile Archive screen and the desktop list pane, Figma D-09). */
export function ArchiveList() {
  const uid = useAuthStore((state) => state.uid)
  const [completed, setCompleted] = useState<Kameti[] | null>(null)

  useEffect(() => {
    if (!uid) return
    const subscription = kametiRepository
      .observeDashboard(uid as UserId)
      .subscribe((next) => setCompleted(next.filter((kameti) => isFinished(kameti, new Date()))))
    return () => subscription.unsubscribe()
  }, [uid])

  // The archive only exists once something has finished; a stale link goes home.
  if (completed?.length === 0) return <Navigate to="/dashboard" replace />

  return (
    <>
      {completed === null ? (
        <Skeleton className="h-20 w-full" />
      ) : (
        completed.map((kameti) => (
          <div key={kameti.id} className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-card p-4">
            <Link to={`/kameti/${kameti.id}/${kameti.managerId === uid ? 'manager' : 'contributor'}`} className="min-w-0 flex-1">
              <p className="line-clamp-2 wrap-anywhere text-base font-semibold text-ink">{kameti.name}</p>
              <p className="text-sm text-ink-muted">
                Finished · {kameti.memberOrder.length}/{kameti.memberOrder.length}
              </p>
            </Link>
            {kameti.managerId === uid && (
              <Link
                to={`/kameti/create?from=${kameti.id}`}
                aria-label={`Start ${kameti.name} again`}
                className="touch-target inline-flex items-center justify-center rounded-full bg-mint-subtle text-primary"
              >
                <RefreshCw className="size-5" />
              </Link>
            )}
          </div>
        ))
      )}
    </>
  )
}
