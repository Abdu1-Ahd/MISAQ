import { AppError, type AppErrorCode } from './AppError'

/**
 * Maps Firebase/browser errors to the app error taxonomy (TRAD §7) by duck-typing
 * `error.code` — avoids importing the Firebase SDK outside core/firebase.
 */
const firebaseCodeMap: Record<string, AppErrorCode> = {
  'permission-denied': 'permission-denied',
  unauthenticated: 'permission-denied',
  unavailable: 'offline',
  'deadline-exceeded': 'offline',
  cancelled: 'offline',
  aborted: 'conflict',
  'already-exists': 'conflict',
  'failed-precondition': 'validation',
  'not-found': 'validation',
  'invalid-argument': 'validation',
  'out-of-range': 'validation',
  'resource-exhausted': 'quota',
}

/** Sign-in codes in plain words. An empty message means there is nothing to tell: the user closed the window. */
const authMessages: Record<string, string> = {
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': '',
  'auth/user-cancelled': '',
  'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups and try again.',
  'auth/user-disabled': 'This account has been turned off.',
  'auth/email-already-in-use': 'You already have an account. Sign in.',
  'auth/invalid-credential': 'Email or password is wrong. If you joined with Google, use Google.',
  'auth/wrong-password': 'Email or password is wrong. If you joined with Google, use Google.',
  'auth/user-not-found': 'Email or password is wrong. If you joined with Google, use Google.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Use at least 8 letters or numbers.',
  'auth/too-many-requests': 'Too many tries. Wait a little, then try again.',
  'auth/network-request-failed': 'No internet. Check your connection and try again.',
  'auth/operation-not-allowed': 'Email sign-in is not ready yet. Use Google.',
  'auth/account-exists-with-different-credential': 'This email already has an account. Sign in with your password.',
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error
  if (error instanceof Error) {
    const code = (error as Error & { code?: unknown }).code
    if (typeof code === 'string') {
      const mapped = firebaseCodeMap[code]
      if (mapped) return new AppError(mapped, error.message, { cause: error })
      if (code.startsWith('auth/')) return new AppError('unknown', authMessages[code] ?? 'Could not sign in. Check your connection and try again.', { cause: error })
    }
    if (error.name === 'TypeError' && /fetch|network/i.test(error.message)) return new AppError('offline', 'You appear to be offline.', { cause: error })
  }
  return new AppError('unknown', error instanceof Error ? error.message : 'Something went wrong.', { cause: error })
}

/** Only what passes by itself retries (connectivity, the daily free quota); everything else surfaces to the user (plan §15.7). */
export function isRetryableAppError(error: AppError): boolean {
  return error.code === 'offline' || error.code === 'quota'
}
