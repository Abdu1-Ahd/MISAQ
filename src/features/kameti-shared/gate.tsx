import { Link } from 'react-router-dom'
import { Button, Screen, Skeleton, StatusScreen } from '../../components'
import type { useKameti } from './useKameti'

/** "State: Loading" — skeleton bars in the screen frame. */
export function LoadingScreen() {
  return (
    <Screen>
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="mt-2 h-24 w-full" />
      </div>
    </Screen>
  )
}

/** "State: No access". */
export function NoAccessScreen() {
  return (
    <StatusScreen
      title="No access"
      message="Ask the Manager to invite you."
      action={
        <Link to="/dashboard" className="contents">
          <Button className="w-full" tabIndex={-1}>Back</Button>
        </Link>
      }
    />
  )
}

/** Loading / not-found / not-a-member guard shared by every Kameti screen. Returns null when the screen may render. */
export function gate(data: ReturnType<typeof useKameti>, requireManager = false) {
  if (data.loading) return <LoadingScreen />
  if (!data.detail || !data.isMember || (requireManager && !data.isManager)) return <NoAccessScreen />
  return null
}
