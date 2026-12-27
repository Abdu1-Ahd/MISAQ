import { useEffect, type PropsWithChildren } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../features/auth/authStore'
import { userRepository } from '../core/repository/userRepository'
import { hasSignedInBefore } from '../core/repository/deviceOwner'
import { isMockMode } from '../core/config/env'
import { LoadingState } from '../components'
import type { UserId } from '../types/common'

/**
 * UX convenience only — Firestore Rules remain the security boundary (TRAD §5).
 * Signed-out → sign-in or sign-up; profile missing or incomplete → sign-up.
 */
export function RouteGuard({ children }: PropsWithChildren) {
  const status = useAuthStore((state) => state.status)
  const uid = useAuthStore((state) => state.uid)
  const { pathname } = useLocation()
  const onboardingComplete = useAuthStore((state) => state.onboardingComplete)
  const setOnboardingComplete = useAuthStore((state) => state.setOnboardingComplete)
  const profileReady = useAuthStore((state) => state.profileReady)
  const signedOutByChoice = useAuthStore((state) => state.signedOutByChoice)
  const sessionExpired = useAuthStore((state) => state.sessionExpired)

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

  if (status === 'loading') return <LoadingState />
  // Keep the target (e.g. an invite link) so sign-in can return to it.
  // A phone nobody has signed in on is someone new, usually with an invite.
  if (status === 'signed-out') return <Navigate to={sessionExpired || signedOutByChoice || hasSignedInBefore() ? '/sign-in' : '/sign-up'} replace state={signedOutByChoice ? undefined : { from: pathname }} />
  if (!profileReady || onboardingComplete === null) return <LoadingState />
  if (onboardingComplete === false) return <Navigate to="/sign-up" replace state={{ from: pathname }} />
  return children
}
