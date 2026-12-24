import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Button, InlineError, StatusScreen, Wordmark } from '../../components'
import { errorMessage } from '../../core/errors/AppError'
import { isMockMode } from '../../core/config/env'
import appIcon from '../../assets/app-icon.webp'
import { useAuthStore } from './authStore'

/** S-01 Welcome / Google sign-in, and "State: Session expired". Google is the only sign-in method (PRD F-01). */
export default function SignInScreen() {
  const status = useAuthStore((state) => state.status)
  const location = useLocation()
  const sessionExpired = useAuthStore((state) => state.sessionExpired)
  const setStatus = useAuthStore((state) => state.setStatus)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (status === 'signed-in') return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/dashboard'} replace />

  async function handleSignIn() {
    setLoading(true)
    setError(null)
    try {
      if (isMockMode) {
        setStatus('signed-in')
        return
      }
      await (await import('../../core/repository/authService')).signIn()
    } catch (err) {
      setError(navigator.onLine ? errorMessage(err) : 'No internet. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  const signInButton = (label: string) => (
    <div className="flex flex-col gap-3">
      {error && <InlineError message={error} />}
      <Button loading={loading} onClick={handleSignIn} className="w-full">
        {label}
      </Button>
    </div>
  )

  if (sessionExpired) {
    return <StatusScreen title="Signed out" message="Sign in again to continue." action={signInButton('Sign in')} />
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 pt-12 pb-4">
      <div className="flex flex-col items-center gap-2.5">
        <span className="flex size-21 items-center justify-center overflow-hidden rounded-3xl bg-primary">
          <img src={appIcon} alt="" className="size-[78px]" />
        </span>
        <Wordmark className="h-[60px]" />
      </div>
      <div className="mt-6 text-center">
        <h1 className="text-[28px] leading-9 font-bold text-ink">
          Know your turn.
          <br />
          Know who paid.
        </h1>
        <p className="mt-2 text-base text-ink-muted">Works offline too.</p>
      </div>
      <div className="flex-1" />
      {signInButton('Continue with Google')}
    </main>
  )
}
