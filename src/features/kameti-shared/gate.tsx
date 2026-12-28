import { ButtonLink, LoadingState, StatusScreen } from '../../components'
import type { useKameti } from './useKameti'

/** "You don't have a seat here" (Figma X4). */
export function NoAccessScreen() {
  return (
    <StatusScreen
      title="You don’t have a seat here"
      message="Only people in this Kameti can open it. Ask the manager for an invite."
      back="/dashboard"
      action={
        <>
          <ButtonLink to="/dashboard" className="w-full">Go home</ButtonLink>
          <ButtonLink to="/join" variant="tonal" className="w-full">Join a Kameti</ButtonLink>
        </>
      }
    />
  )
}

/** Loading / not-found / not-a-member guard shared by every Kameti screen. Returns null when the screen may render. */
export function gate(data: ReturnType<typeof useKameti>, requireManager = false) {
  if (data.loading) return <LoadingState />
  if (!data.detail || !data.isMember || (requireManager && !data.isManager)) return <NoAccessScreen />
  return null
}
