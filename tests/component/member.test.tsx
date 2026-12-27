import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../src/components'
import { database } from '../../src/core/db/database'
import { useAuthStore } from '../../src/features/auth/authStore'
import ContributorKametiScreen from '../../src/features/kameti-contributor-view/ContributorKametiScreen'
import JoinCodeScreen from '../../src/features/kameti-join/JoinCodeScreen'
import JoinKametiScreen from '../../src/features/kameti-join/JoinKametiScreen'
import HistoryScreen from '../../src/features/kameti-manager-view/HistoryScreen'
import type { Kameti } from '../../src/types/kameti'
import type { UserProfile } from '../../src/types/user'
import type { UserId } from '../../src/types/common'

const invite = vi.hoisted(() => ({ fetch: vi.fn(), join: vi.fn() }))
vi.mock('../../src/core/config/env', () => ({ isMockMode: true }))
vi.mock('../../src/core/repository/inviteService', () => ({ fetchInvite: invite.fetch, joinInvite: invite.join }))

const BOSS = 'boss' as UserId
const ME = 'me' as UserId
const kameti = (over: Partial<Kameti> = {}): Kameti => ({
  id: 'k1' as Kameti['id'], name: 'Gulshan Family', managerId: BOSS, amount: 10000, frequencyValue: 1, frequencyUnit: 'months', memberCap: 3,
  memberIds: [BOSS], memberOrder: [BOSS], memberNames: { [BOSS]: 'Bilal' }, status: 'processing',
  updatedAt: '2026-01-01T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z', version: 1, schemaVersion: 1, ...over,
})
const profile = (over: Partial<UserProfile> = {}): UserProfile => ({
  id: ME, displayName: 'Sara', email: 'sara@example.com', phone: '+923001234567', onboardingComplete: true,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...over,
})

function Where() {
  const { pathname, search } = useLocation()
  return <p data-testid="address">{pathname + search}</p>
}
const open = (path: string, pattern: string, element: ReactElement) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={pattern} element={element} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
        <Where />
      </MemoryRouter>
    </ToastProvider>,
  )
const address = () => screen.getByTestId('address').textContent

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})
beforeEach(async () => {
  await Promise.all(database.tables.map((table) => table.clear()))
  invite.fetch.mockReset()
  invite.join.mockReset().mockResolvedValue(undefined)
  useAuthStore.setState({ status: 'signed-in', uid: ME, profileReady: true })
})

describe('Join: finding the invite', () => {
  const start = (path = '/join') => open(path, '/join', <JoinCodeScreen />)

  it('offers Scan and Code', async () => {
    start()
    await userEvent.click(screen.getByRole('link', { name: 'Code' }))
    expect(address()).toBe('/join?with=code')
    expect(screen.getByRole('link', { name: 'Scan QR code' })).toBeInTheDocument()
  })

  it('refuses a wrong code and opens a right one', async () => {
    start('/join?with=code')
    const box = screen.getByLabelText('Invite code')
    await userEvent.type(box, '!!')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('alert')).toHaveTextContent('This isn’t a MISAQ invite')
    await userEvent.clear(box)
    await userEvent.type(box, 'k7mp-4rtx')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(address()).toBe('/join/K7MP4RTX')
  })

  it('says when the camera is blocked, and asks again on Try again', async () => {
    const getUserMedia = vi.fn().mockRejectedValue(new Error('no'))
    vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia }, onLine: true })
    start('/join?with=scan')
    expect(await screen.findByRole('heading', { name: 'MISAQ can’t use your camera' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2))
    vi.unstubAllGlobals()
  })
})

describe('Join: the invite itself', () => {
  const see = () => open('/join/token-1234', '/join/:id', <JoinKametiScreen />)

  it('shows the terms and the number line; Decline joins nothing and shares nothing', async () => {
    await database.users.put(profile())
    invite.fetch.mockResolvedValue(kameti())
    see()
    expect(await screen.findByRole('heading', { name: 'This seat is yours' })).toBeInTheDocument()
    expect(screen.getByText('Rs 10,000 each month for 3 months')).toBeInTheDocument()
    expect(screen.getByText('With all 3 people, you get Rs 30,000 on your turn.')).toBeInTheDocument()
    expect(screen.getByText('Only people in your Kameti see your number')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Decline' }))
    expect(invite.join).not.toHaveBeenCalled()
    expect((await database.users.get(ME))?.phoneShared).toBeUndefined()
  })

  it('Join takes the seat and turns number sharing on for an older account', async () => {
    await database.users.put(profile())
    invite.fetch.mockResolvedValue(kameti())
    see()
    await userEvent.click(await screen.findByRole('button', { name: 'Join' }))
    await waitFor(() => expect(address()).toBe('/kameti/k1/contributor'))
    expect(invite.join).toHaveBeenCalled()
    expect((await database.users.get(ME))?.phoneShared).toBe(true)
  })

  it('says when the last seat went while deciding', async () => {
    await database.users.put(profile())
    invite.fetch.mockResolvedValueOnce(kameti()).mockResolvedValue(kameti({ memberIds: [BOSS, 'a' as UserId, 'b' as UserId] }))
    invite.join.mockRejectedValue(Object.assign(new Error('no'), { code: 'permission-denied' }))
    see()
    await userEvent.click(await screen.findByRole('button', { name: 'Join' }))
    expect(await screen.findByRole('heading', { name: 'Every seat is taken' })).toBeInTheDocument()
    expect((await database.users.get(ME))?.phoneShared).toBeUndefined()
  })

  it('tries the invite again after a failure', async () => {
    invite.fetch.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(kameti())
    see()
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: 'Join' })).toBeInTheDocument()
  })
})

describe('the member’s Kameti', () => {
  const seed = async () => {
    const start = new Date(Date.now() - 86_400_000 * 2).toISOString()
    await database.kametis.put(kameti({ status: 'active', firstTurnDate: start, memberIds: [BOSS, ME], memberOrder: [BOSS, ME], memberCap: 2, memberNames: { [BOSS]: 'Bilal', [ME]: 'Sara' } }))
    await database.periods.put({
      id: 'k1-0' as never, kametiId: 'k1' as never, periodIndex: 0, turnHolderUid: BOSS, managerId: BOSS, memberIds: [BOSS, ME], amount: 10000,
      startDate: start, endDate: new Date(Date.now() + 86_400_000 * 20).toISOString(), createdAt: start,
      payments: { [BOSS]: { status: 'paid' }, [ME]: { status: 'pending' } } as never,
    })
  }

  it('says what to pay, with nothing to change', async () => {
    await seed()
    open('/kameti/k1/contributor', '/kameti/:id/contributor', <ContributorKametiScreen />)
    expect(await screen.findByRole('heading', { name: 'Pay Rs 10,000' })).toBeInTheDocument()
    expect(screen.getByText('2 days late')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Got it|Remove|I have paid/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Bilal' }))
    expect(await screen.findByRole('heading', { name: 'Bilal' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/kameti/k1/contributor')
  })

  it('can read the history, without the way into payments', async () => {
    await seed()
    open('/kameti/k1/history', '/kameti/:id/history', <HistoryScreen />)
    expect(await screen.findByRole('heading', { name: 'History' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Open/ })).not.toBeInTheDocument()
  })
})
