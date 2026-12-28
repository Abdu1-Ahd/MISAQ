import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from '../../src/app/ErrorBoundary'
import { Providers } from '../../src/app/providers'
import { useAuthStore } from '../../src/features/auth/authStore'

const mocks = vi.hoisted(() => {
  const stop = vi.fn()
  return {
    stop,
    start: vi.fn(() => stop),
    sending: false,
    reload: vi.fn(),
    claimDevice: vi.fn(),
    lastProfile: vi.fn(async (): Promise<{ id: string; onboardingComplete: boolean } | undefined> => undefined),
    pull: vi.fn(async () => undefined),
    listener: undefined as ((user: { uid: string } | null) => Promise<void>) | undefined,
  }
})

vi.mock('../../src/core/config/env', () => ({ env: { VITE_MOCK_MODE: 'false' }, isMockMode: false }))
vi.mock('../../src/core/db/migrations', () => ({ runMigrations: () => new Promise(() => undefined) }))
vi.mock('../../src/core/sync/syncEngine', () => ({ startSyncLoop: mocks.start, isSending: () => mocks.sending }))
vi.mock('../../src/core/repository/authService', () => ({ claimDevice: mocks.claimDevice, lastProfile: mocks.lastProfile }))
vi.mock('../../src/core/firebase/remoteSync', () => ({ pullProfile: mocks.pull, startRemoteSync: () => () => undefined }))
vi.mock('../../src/core/firebase/auth', () => ({
  observeAuth: (listener: NonNullable<typeof mocks.listener>) => {
    mocks.listener = listener
    return () => undefined
  },
}))

const mount = async () => {
  const view = render(<Providers>app</Providers>)
  await vi.waitFor(() => expect(mocks.listener).toBeDefined())
  return view
}
const report = (uid: string | null) => act(() => mocks.listener!(uid ? { uid } : null))
/** Reports a user whose claimDevice stays unfinished until the returned function is called. */
const reportSlowly = async (uid: string) => {
  let finish!: () => void
  mocks.claimDevice.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)))
  const done = mocks.listener!({ uid })
  await vi.waitFor(() => expect(mocks.claimDevice).toHaveBeenLastCalledWith(uid))
  return () => act(async () => {
    finish()
    await done
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.listener = undefined
  mocks.sending = false
  vi.stubGlobal('location', { replace: mocks.reload })
})

describe('Providers sync loop', () => {
  it('waits for a user and for the device to be claimed', async () => {
    await mount()
    expect(mocks.start).not.toHaveBeenCalled()
    const finish = await reportSlowly('a')
    expect(mocks.start).not.toHaveBeenCalled()
    await finish()
    expect(mocks.start).toHaveBeenCalledTimes(1)
  })

  it('stops on sign-out, and on unmount', async () => {
    const view = await mount()
    await report('a')
    await report(null)
    expect(mocks.stop).toHaveBeenCalledTimes(1)
    await report('a')
    view.unmount()
    expect(mocks.stop).toHaveBeenCalledTimes(2)
  })

  it('keeps one loop for the same user and replaces it for another', async () => {
    await mount()
    await report('a')
    await report('a')
    expect(mocks.start).toHaveBeenCalledTimes(1)
    await report('b')
    expect(mocks.stop).toHaveBeenCalledTimes(1)
    expect(mocks.start).toHaveBeenCalledTimes(2)
  })

  it('reloads a tab left mid-send when its person signs out elsewhere, and no other', async () => {
    await mount()
    await report('a')
    await report(null)
    expect(mocks.reload).not.toHaveBeenCalled()
    await report('a')
    mocks.sending = true
    await report(null)
    expect(mocks.reload).toHaveBeenCalledWith('/sign-in')
  })

  it('opens at once when this phone already holds the profile, however slow the server is', async () => {
    mocks.lastProfile.mockResolvedValueOnce({ id: 'a', onboardingComplete: true })
    mocks.pull.mockImplementationOnce(() => new Promise<undefined>(() => undefined))
    await mount()
    await report('a')
    await vi.waitFor(() => expect(useAuthStore.getState().profileReady).toBe(true))
  })

  it('shows "This didn’t load" when the phone cannot be got ready', async () => {
    mocks.claimDevice.mockRejectedValueOnce(new Error('storage refused'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(<ErrorBoundary><Providers>app</Providers></ErrorBoundary>)
    await vi.waitFor(() => expect(mocks.listener).toBeDefined())
    await report('a')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('starts nothing when sign-out arrives while the device is still being claimed', async () => {
    await mount()
    const finish = await reportSlowly('a')
    await report(null)
    await finish()
    expect(mocks.start).not.toHaveBeenCalled()
  })
})
