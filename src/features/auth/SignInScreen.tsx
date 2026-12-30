import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Button, InlineError, Input } from '../../components'
import { AVATARS } from '../../components/circle/avatars'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { Seat } from '../../components/circle/Seat'
import { EmptyCircle } from '../../components/circle/states'
import { isMockMode } from '../../core/config/env'
import { errorMessage } from '../../core/errors/AppError'
import * as authService from '../../core/repository/authService'
import type { UserProfile } from '../../types/user'
import { useAuthStore } from './authStore'
import { AuthScreen, GoogleButton, MethodToggle, PasswordInput, type Method } from './parts'

/** Figma I1, I2 and X3 "Signed out". */
export default function SignInScreen() {
  const status = useAuthStore((state) => state.status)
  const sessionExpired = useAuthStore((state) => state.sessionExpired)
  const setStatus = useAuthStore((state) => state.setStatus)
  const location = useLocation()
  const [method, setMethod] = useState<Method>('google')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (status === 'signed-in') return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/dashboard'} replace />
  if (sessionExpired) return <SignedOut />

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await action()
    } catch (err) {
      setError(navigator.onLine ? errorMessage(err) : 'No internet. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      if (isMockMode) return setStatus('signed-in')
      if (method === 'google') await authService.signIn()
      else await authService.signInWithEmail(email.trim(), password)
    })
  }

  function forgot() {
    if (!email.trim()) return setError('Type your email first.')
    void run(async () => {
      await authService.resetPassword(email.trim())
      setNotice('If this email has an account, we sent a link. Check spam too.')
    })
  }

  return (
    <AuthScreen title="Welcome back" socket={<Seat state="you" size={68} />}>
      <MethodToggle value={method} onChange={(next) => { setMethod(next); setError(null); setNotice(null) }} />
      <form data-flow onSubmit={submit} noValidate className="flex flex-col gap-2.5">
        {method === 'email' && (
          <>
            <Input label="Email" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
            <PasswordInput autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </>
        )}
        {error && <InlineError message={error} />}
        {method === 'google' ? (
          <GoogleButton loading={busy} />
        ) : (
          <>
            <Button type="submit" loading={busy} disabled={!email.trim() || !password} className="min-h-14 w-full">
              Sign in
            </Button>
            <button type="button" onClick={forgot} className="touch-target text-base font-bold text-primary">
              Forgot password?
            </button>
          </>
        )}
      </form>
      {notice && <p role="status" className="text-center text-base text-ink-muted">{notice}</p>}
      <p className="text-center text-base text-ink-muted">
        New here?{' '}
        <Link to="/sign-up" state={location.state} className="touch-target inline-flex items-center font-extrabold text-primary">
          Create account
        </Link>
      </p>
    </AuthScreen>
  )
}

function SignedOut() {
  const acknowledge = useAuthStore((state) => state.acknowledgeSignedOut)
  const [profile, setProfile] = useState<UserProfile>()
  useEffect(() => {
    void authService.lastProfile().then(setProfile)
  }, [])
  return (
    <CircleScreen
      circle={<EmptyCircle />}
      socket={<Seat state={profile ? 'member' : 'you'} size={68} name={profile?.displayName} picture={profile?.picture && AVATARS[profile.picture]} />}
    >
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-xl font-bold text-ink">You’ve been signed out</h1>
        <p className="pb-6 text-base text-ink-muted">Sign in again to get back to your seat.</p>
        <Button className="w-full" onClick={acknowledge}>
          Sign in
        </Button>
      </div>
    </CircleScreen>
  )
}
