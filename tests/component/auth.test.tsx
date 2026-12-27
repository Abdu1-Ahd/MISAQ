import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RouteGuard } from '../../src/app/RouteGuard'
import { database } from '../../src/core/db/database'
import { toAppError } from '../../src/core/errors/errorMapping'
import SignInScreen from '../../src/features/auth/SignInScreen'
import SignUpScreen from '../../src/features/auth/SignUpScreen'
import { useAuthStore } from '../../src/features/auth/authStore'
import type { UserId } from '../../src/types/common'

const auth = vi.hoisted(() => ({
  signIn: vi.fn(),
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  resetPassword: vi.fn(),
  refreshProfile: vi.fn(),
  currentEmail: vi.fn(async () => 'new@example.com'),
  lastProfile: vi.fn(async () => undefined),
}))
// A real (not mock-mode) sign-in, whatever the local .env says.
vi.mock('../../src/core/config/env', () => ({ isMockMode: false }))
vi.mock('../../src/core/repository/authService', () => auth)
const device = vi.hoisted(() => ({ hasSignedInBefore: vi.fn(() => false) }))
vi.mock('../../src/core/repository/deviceOwner', () => device)

const UID = 'new-user' as UserId
const firebaseError = (code: string) => toAppError(Object.assign(new Error(code), { code }))
/** What providers.tsx does once Firebase reports a sign-in. */
const signedIn = () => useAuthStore.setState({ status: 'signed-in', uid: UID, profileReady: true })
const savedProfile = () => database.users.get(UID)

const open = (path = '/join/invite-123') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/join/:id" element={<RouteGuard><p>Invite screen</p></RouteGuard>} />
        <Route path="/sign-up" element={<SignUpScreen />} />
        <Route path="/sign-in" element={<SignInScreen />} />
        <Route path="/dashboard" element={<p>Home screen</p>} />
      </Routes>
    </MemoryRouter>,
  )

const fillDetails = async () => {
  await userEvent.type(await screen.findByLabelText('Your name'), 'Sara Khan')
  await userEvent.type(screen.getByLabelText('Mobile number'), '03001234567')
}
const pickEmail = async () => {
  await userEvent.click(screen.getByRole('radio', { name: 'Email' }))
  await userEvent.type(screen.getByLabelText('Email'), 'sara@example.com')
  await userEvent.type(screen.getByLabelText('Password'), 'secret123')
}

beforeEach(async () => {
  await database.delete()
  await database.open()
  vi.clearAllMocks()
  auth.refreshProfile.mockReset()
  device.hasSignedInBefore.mockReturnValue(false)
  auth.signIn.mockImplementation(async () => signedIn())
  auth.signUpWithEmail.mockImplementation(async () => signedIn())
  useAuthStore.setState({ status: 'signed-out', uid: null, profileReady: false, onboardingComplete: null, sessionExpired: false, signedOutByChoice: false })
})

describe('Sign up', () => {
  it('opens for a new phone, saves the profile and returns to the invite', async () => {
    open()
    await fillDetails()
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    await screen.findByRole('heading', { name: 'Welcome, Sara' })
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Skip for now' }))
    expect(await screen.findByText('Invite screen')).toBeInTheDocument()
    expect(await savedProfile()).toMatchObject({ displayName: 'Sara Khan', phone: '+923001234567', phoneShared: true, email: 'new@example.com' })
  })

  it('saves the chosen picture, with email', async () => {
    open()
    await fillDetails()
    await pickEmail()
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByRole('heading', { name: 'Welcome, Sara' })
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Picture 3' }))
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(await screen.findByText('Invite screen')).toBeInTheDocument()
    expect(auth.signUpWithEmail).toHaveBeenCalledWith('sara@example.com', 'secret123')
    expect((await savedProfile())?.picture).toBe('hina')
  })

  it('does not sign in until the details are right', async () => {
    open('/sign-up')
    await userEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }))
    expect(screen.getByText('Enter your name (at least 2 letters).')).toBeInTheDocument()
    expect(auth.signIn).not.toHaveBeenCalled()
  })

  it('leaves an existing profile as it is', async () => {
    const before = { id: UID, displayName: 'Old Name', email: 'o@example.com', phone: '+923111111111', onboardingComplete: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
    auth.refreshProfile.mockImplementation(async () => void (await database.users.put(before)))
    open()
    await fillDetails()
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    expect(await screen.findByText('Invite screen')).toBeInTheDocument()
    expect(await savedProfile()).toEqual(before)
  })

  it('saves nothing while the server profile cannot be read, then tries again', async () => {
    auth.refreshProfile.mockRejectedValueOnce(new Error('offline'))
    open('/sign-up')
    await fillDetails()
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(await savedProfile()).toBeUndefined()
    expect(screen.getByLabelText('Your name')).toHaveValue('Sara Khan')
    await userEvent.click(retry)
    expect(await screen.findByRole('heading', { name: 'Welcome, Sara' })).toBeInTheDocument()
  })

  it('says when the email already has an account', async () => {
    auth.signUpWithEmail.mockRejectedValue(firebaseError('auth/email-already-in-use'))
    open('/sign-up')
    await fillDetails()
    await pickEmail()
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('You already have an account. Sign in.')).toBeInTheDocument()
  })

  it('asks a Google sign-in with no profile only for name and mobile', async () => {
    signedIn()
    open()
    await fillDetails()
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('heading', { name: 'Welcome, Sara' })).toBeInTheDocument()
    expect(auth.signIn).not.toHaveBeenCalled()
  })

  it('keeps the invite through Sign in and back', async () => {
    open()
    await userEvent.click(await screen.findByRole('link', { name: 'Sign in' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Create account' }))
    await fillDetails()
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    await screen.findByRole('heading', { name: 'Welcome, Sara' })
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Skip for now' }))
    expect(await screen.findByText('Invite screen')).toBeInTheDocument()
  })
})

describe('Sign in', () => {
  it('opens on a phone someone has used', async () => {
    device.hasSignedInBefore.mockReturnValue(true)
    open()
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })

  it('shows one plain message for a wrong password', async () => {
    auth.signInWithEmail.mockRejectedValue(firebaseError('auth/invalid-credential'))
    open('/sign-in')
    await pickEmail()
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Email or password is wrong. If you joined with Google, use Google.')).toBeInTheDocument()
  })

  it('sends a reset link without saying whether the account exists', async () => {
    open('/sign-in')
    await userEvent.click(screen.getByRole('radio', { name: 'Email' }))
    await userEvent.type(screen.getByLabelText('Email'), 'sara@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    expect(await screen.findByRole('status')).toHaveTextContent('If this email has an account, we sent a link. Check spam too.')
    expect(auth.resetPassword).toHaveBeenCalledWith('sara@example.com')
  })

  it('says "signed out" first when the session ended by itself', async () => {
    useAuthStore.setState({ sessionExpired: true })
    open('/sign-in')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument())
  })
})
