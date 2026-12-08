import { useEffect, type PropsWithChildren } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../features/auth/authStore'
import { userRepository } from '../core/repository/userRepository'
import { isMockMode } from '../core/config/env'
import { LoadingState } from '../components'
import type { UserId } from '../types/common'

/**
 * UX convenience only — Firestore Rules remain the security boundary (TRAD §5).
 * Signed-out → sign-in; profile missing or incomplete → onboarding.
 */
export function RouteGuard({ children }: PropsWithChildren) {
  const status = useAuthStore((state) => state.status)
  const uid = useAuthStore((state) => state.uid)
  const { pathname } = useLocation()
  const onboardingComplete = useAuthStore((state) => state.onboardingComplete)
  const setOnboardingComplete = useAuthStore((state) => state.setOnboardingComplete)
  const profileReady = useAuthStore((state) => state.profileReady)
  const signedOutByChoice = useAuthStore((state) => state.signedOutByChoice)

  useEffect(() => {
    if (status !== 'signed-in' || !uid || !profileReady) return
    let cancelled = false
    void userRepository.getById(uid as UserId).then((profile) => {
      // Mock mode seeds its profile asynchronously, so a missing one is not "new user" there.
      if (!cancelled) setOnboardingComplete(profile ? profile.onboardingComplete : isMockMode)
    })
    return () => {
      cancelled = true
    }
  }, [status, uid, profileReady, setOnboardingComplete])

  if (status === 'loading') return <div className="grid min-h-screen place-items-center"><LoadingState /></div>
  // Keep the target (e.g. an invite link) so sign-in can return to it.
  if (status === 'signed-out') return <Navigate to="/sign-in" replace state={signedOutByChoice ? undefined : { from: pathname }} />
  if (!profileReady || onboardingComplete === null) return <div className="grid min-h-screen place-items-center"><LoadingState /></div>
  if (onboardingComplete === false && pathname !== '/onboarding') return <Navigate to="/onboarding" replace state={{ from: pathname }} />
  return children
}
