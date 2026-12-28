import { create } from 'zustand'
import { isMockMode } from '../../core/config/env'
import type { AuthStatus } from './auth.types'

const MOCK_UID = 'mock-user'

interface AuthState {
  status: AuthStatus
  uid: string | null
  /** null = not checked yet. Set by RouteGuard, flipped to true by onboarding. */
  onboardingComplete: boolean | null
  /** False until the signed-in user's server profile has been looked up, so a returning user isn't sent to onboarding. */
  profileReady: boolean
  setProfileReady: (value: boolean) => void
  /** True when a signed-in session ended without the user tapping Sign out ("State: Session expired"). */
  sessionExpired: boolean
  /** Set while the user's own Sign out is in flight, so it isn't reported as an expired session. */
  signingOut: boolean
  /** The user tapped Sign out, so whoever signs in next starts on Home, not on this person's page. */
  signedOutByChoice: boolean
  setOnboardingComplete: (value: boolean | null) => void
  setStatus: (status: AuthStatus, uid?: string | null) => void
  signOut: () => Promise<void>
  deleteAccount: (password?: string) => Promise<void>
  /** From "You've been signed out" on to the Sign in screen. */
  acknowledgeSignedOut: () => void
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: isMockMode ? 'signed-in' : 'loading',
  uid: isMockMode ? MOCK_UID : null,
  onboardingComplete: null,
  profileReady: isMockMode,
  setProfileReady: (profileReady) => set({ profileReady }),
  sessionExpired: false,
  signingOut: false,
  signedOutByChoice: false,
  setOnboardingComplete: (onboardingComplete) => set({ onboardingComplete }),
  setStatus: (status, uid = null) =>
    set((state) => ({
      status,
      uid: status === 'signed-in' ? (uid ?? MOCK_UID) : null,
      sessionExpired: status === 'signed-out' ? state.sessionExpired || (state.status === 'signed-in' && !state.signingOut) : false,
      signingOut: false,
      signedOutByChoice: status === 'signed-out' && (state.signingOut || state.signedOutByChoice),
      profileReady: status === state.status ? state.profileReady : isMockMode,
      onboardingComplete: status === 'signed-in' ? state.onboardingComplete : null,
    })),
  signOut: async () => {
    set({ signingOut: true })
    if (!isMockMode) {
      await (await import('../../core/repository/authService')).signOut()
      // A fresh page: a send of this person's that never got its answer would hold up the next person's changes.
      window.location.replace('/sign-in')
    }
    get().setStatus('signed-out')
  },
  acknowledgeSignedOut: () => set({ sessionExpired: false }),
  deleteAccount: async (password) => {
    // Set first: the session ends part-way through, and that is not an expired one.
    set({ signingOut: true })
    try {
      await (await import('../../core/repository/authService')).deleteAccount(get().uid!, password)
    } catch (error) {
      set({ signingOut: false })
      throw error
    }
    if (!isMockMode) window.location.replace('/sign-in')
    get().setStatus('signed-out')
  },
}))

export const MOCK_USER_ID = MOCK_UID
