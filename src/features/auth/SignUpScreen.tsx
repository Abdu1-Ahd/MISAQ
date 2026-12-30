import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button, InlineError, Input, LoadingState } from '../../components'
import { Seat } from '../../components/circle/Seat'
import { isMockMode } from '../../core/config/env'
import { errorMessage } from '../../core/errors/AppError'
import * as authService from '../../core/repository/authService'
import { userRepository } from '../../core/repository/userRepository'
import type { UserId } from '../../types/common'
import type { UserProfile } from '../../types/user'
import { mobileError, toNationalMobile } from '../../utils/phone'
import { useAuthStore } from './authStore'
import { ChoosePicture, Welcome } from './NewSeat'
import { AuthScreen, GoogleButton, MethodToggle, PasswordInput, type Method } from './parts'

/**
 * Figma U1–U5: name and mobile, then Google or email; welcome; choose a picture.
 * The profile is saved only once the person is signed in and their server profile has been looked up.
 */
export default function SignUpScreen() {
  const status = useAuthStore((state) => state.status)
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const profileReady = useAuthStore((state) => state.profileReady)
  const setOnboardingComplete = useAuthStore((state) => state.setOnboardingComplete)
  const setStatus = useAuthStore((state) => state.setStatus)
  const navigate = useNavigate()
  const location = useLocation()
  // Where the person was heading, usually an invite link.
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard'
  const [method, setMethod] = useState<Method>('google')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tried, setTried] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** The signed-in person who was found to have no profile yet. */
  const [newUid, setNewUid] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [created, setCreated] = useState<UserProfile>()
  const [step, setStep] = useState<'form' | 'welcome' | 'picture'>('form')
  const signedIn = status === 'signed-in'

  // Arrived already signed in: either there is nothing to do, or only the name and mobile are missing.
  useEffect(() => {
    if (!signedIn || !uid || !profileReady || pending || step !== 'form' || newUid === uid) return
    void userRepository.getById(uid).then((profile) => (profile?.onboardingComplete ? setDone(true) : setNewUid(uid)))
  }, [signedIn, uid, profileReady, pending, step, newUid])

  useEffect(() => {
    if (!pending || !signedIn || !uid || !profileReady) return
    void (async () => {
      try {
        // Ask the server again: an existing profile must never be written over.
        await authService.refreshProfile(uid)
        const existing = await userRepository.getById(uid)
        if (existing?.onboardingComplete) {
          setOnboardingComplete(true)
          navigate(from, { replace: true })
          return
        }
        const now = new Date().toISOString()
        const profile: UserProfile = {
          ...existing,
          id: uid,
          displayName: name.trim(),
          email: existing?.email ?? (await authService.currentEmail()),
          phone: `+92${phone}`,
          phoneShared: true,
          onboardingComplete: true,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        }
        await userRepository.save(profile)
        setOnboardingComplete(true)
        setCreated(profile)
        setStep('welcome')
      } catch {
        setNewUid(uid)
        setError('Could not save your details. Try again.')
      }
      setPending(false)
    })()
    // Runs once per submit: the typed values are read when the sign-in is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, signedIn, uid, profileReady])

  if (step === 'welcome') return <Welcome name={created!.displayName} onDone={() => setStep('picture')} />
  if (step === 'picture') return <ChoosePicture profile={created!} onDone={() => navigate(from, { replace: true })} />
  if (done) return <Navigate to={from} replace />
  if (status === 'loading' || (signedIn && !pending && newUid !== uid)) return <LoadingState />

  // Already signed in, with no profile: only the name and mobile are missing.
  const connected = signedIn && newUid === uid
  const errors = {
    name: name.trim().length < 2 ? 'Enter your name (at least 2 letters).' : undefined,
    phone: mobileError(`0${phone}`),
    email: connected || method !== 'email' || /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : 'Enter a valid email address.',
    password: connected || method !== 'email' || password.length >= 8 ? undefined : 'Use at least 8 letters or numbers.',
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setTried(true)
    if (Object.values(errors).some(Boolean)) return
    setError(null)
    setPending(true)
    if (signedIn) return
    try {
      if (isMockMode) setStatus('signed-in')
      else if (method === 'google') await authService.signIn()
      else await authService.signUpWithEmail(email.trim(), password)
    } catch (err) {
      setPending(false)
      setError(navigator.onLine ? errorMessage(err) : 'No internet. Check your connection and try again.')
    }
  }

  const initial = name.trim()
  return (
    <AuthScreen title="Take your seat" tall={!connected && method === 'email'} socket={<Seat state={initial ? 'me' : 'you'} size={68} name={initial} />}>
      <form data-flow onSubmit={submit} noValidate className="flex flex-col gap-2.5">
        <Input label="Your name" maxLength={80} autoComplete="name" placeholder="e.g. Ayesha" value={name} onChange={(event) => setName(event.target.value)} error={tried ? errors.name : undefined} />
        <Input
          label="Mobile number"
          prefix="+92"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="300 1234567"
          hint="Only people in your Kameti see it"
          hintClassName="text-center"
          value={phone}
          onChange={(event) => setPhone(toNationalMobile(event.target.value))}
          error={tried ? errors.phone : undefined}
        />
        {!connected && <MethodToggle value={method} onChange={(next) => { setMethod(next); setError(null) }} />}
        {!connected && method === 'email' && (
          <>
            <Input label="Email" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(event) => setEmail(event.target.value)} error={tried ? errors.email : undefined} />
            <PasswordInput autoComplete="new-password" placeholder="At least 8 letters" value={password} onChange={(event) => setPassword(event.target.value)} error={tried ? errors.password : undefined} />
          </>
        )}
        {error && <InlineError message={error} />}
        {!connected && method === 'google' ? (
          <GoogleButton loading={pending} />
        ) : (
          <Button type="submit" loading={pending} className="min-h-14 w-full">
            {connected ? (error ? 'Try again' : 'Continue') : 'Create account'}
          </Button>
        )}
      </form>
      {!signedIn && (
        <p className="text-center text-base text-ink-muted">
          Have an account?{' '}
          <Link to="/sign-in" state={location.state} className="touch-target inline-flex items-center font-extrabold text-primary">
            Sign in
          </Link>
        </p>
      )}
    </AuthScreen>
  )
}
