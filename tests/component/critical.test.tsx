// Critical screen behaviour. IDs match docs/TEST-REPORT.md.
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RouteGuard } from '../../src/app/RouteGuard'
import { ToastProvider } from '../../src/components'
import { database } from '../../src/core/db/database'
import { mobileError, toNationalMobile } from '../../src/utils/phone'
import { useAuthStore } from '../../src/features/auth/authStore'
import ContributorKametiScreen from '../../src/features/kameti-contributor-view/ContributorKametiScreen'
import { amountError } from '../../src/features/kameti-create/KametiFields'
import JoinKametiScreen from '../../src/features/kameti-join/JoinKametiScreen'
import EditKametiScreen from '../../src/features/kameti-manager-view/EditKametiScreen'
import PaymentsScreen from '../../src/features/kameti-manager-view/PaymentsScreen'
import StartScreen from '../../src/features/kameti-manager-view/StartScreen'
import type { Kameti } from '../../src/types/kameti'
import type { UserId } from '../../src/types/common'

const invite = vi.hoisted(() => ({ result: undefined as unknown }))
vi.mock('../../src/core/config/env', () => ({ isMockMode: false }))
vi.mock('../../src/core/repository/inviteService', () => ({ fetchInvite: async () => invite.result, joinInvite: async () => undefined }))

const MANAGER = 'manager-uid' as UserId
const ALI = 'ali-uid' as UserId

const kameti = (overrides: Partial<Kameti> = {}): Kameti => ({
  id: 'k1' as Kameti['id'],
  name: 'Family Committee',
  managerId: MANAGER,
  amount: 10000,
  frequencyValue: 1,
  frequencyUnit: 'months',
  memberCap: 2,
  memberIds: [MANAGER, ALI],
  memberOrder: [MANAGER, ALI],
  memberNames: { [MANAGER]: 'Manager', [ALI]: 'Ali' },
  status: 'processing',
  updatedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  schemaVersion: 1,
  ...overrides,
})

const signInAs = (uid: string) => useAuthStore.setState({ status: 'signed-in', uid, profileReady: true, onboardingComplete: true })

const open = (path: string, pattern: string, element: ReactElement) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={pattern} element={element} />
          <Route path="*" element={<p>Somewhere else</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )

beforeEach(async () => {
  await database.delete()
  await database.open()
  signInAs(MANAGER)
})

describe('ONB — mobile number entry', () => {
  it.each(['03001234567', '0300-1234567', '+92 300 1234567', '923001234567', '3001234567'])('ONB accepts %s', (typed) => {
    expect(toNationalMobile(typed)).toBe('3001234567')
    expect(mobileError(`0${toNationalMobile(typed)}`)).toBeUndefined()
  })
  it('ONB-04 refuses a short number', () => expect(mobileError(`0${toNationalMobile('0300123')}`)).toBeDefined())
  it('ONB typing +92 one key at a time ends the same', () => {
    let value = ''
    for (const key of '+923001234567') value = toNationalMobile(value + key)
    expect(value).toBe('3001234567')
  })
})

describe('AMT — contribution amount', () => {
  it.each([100, 10_000_000])('AMT-01 allows %i', (amount) => expect(amountError(amount)).toBeUndefined())
  it.each([0, 99, 10_000_001, 100.5, -100, Number.NaN])('AMT-02 refuses %s', (amount) => expect(amountError(amount)).toBeDefined())
})

describe('STA — starting a Kameti', () => {
  const startScreen = async () => {
    await database.kametis.put(kameti())
    open('/kameti/k1/start', '/kameti/:id/start', <StartScreen />)
    return screen.findByRole('button', { name: 'Start' })
  }

  it('STA-01 can start from today', async () => expect(await startScreen()).toBeEnabled())

  it('STA-02 cannot start with a first turn date in the past', async () => {
    const button = await startScreen()
    fireEvent.change(screen.getByLabelText('Change first turn date'), { target: { value: '2020-01-01' } })
    expect(button).toBeDisabled()
  })
})

describe('PAY — payments and amounts', () => {
  const periodStart = new Date(Date.now() - 86_400_000 * 40).toISOString()
  const periodEnd = new Date(Date.now() - 86_400_000 * 10).toISOString()
  const seedTurn = async (amount: number) => {
    await database.kametis.put(kameti({ status: 'active', amount, firstTurnDate: periodStart }))
    await database.periods.put({
      id: 'k1-0' as never, kametiId: 'k1' as never, periodIndex: 0, turnHolderUid: MANAGER, managerId: MANAGER, memberIds: [MANAGER, ALI],
      amount: 10000, startDate: periodStart, endDate: periodEnd, createdAt: periodStart,
      payments: { [MANAGER]: { status: 'paid' }, [ALI]: { status: 'pending' } },
    })
  }

  it('PAY-01 tapping a member stores Paid and queues it', async () => {
    await seedTurn(10000)
    open('/kameti/k1/payments?turn=0&view=list', '/kameti/:id/payments', <PaymentsScreen />)
    await userEvent.click(await screen.findByRole('button', { name: /^Ali, pending/ }))
    expect(await screen.findByRole('button', { name: /^Ali, paid/ })).toBeInTheDocument()
    expect((await database.periods.get('k1-0'))?.payments[ALI]?.status).toBe('paid')
    expect(await database.syncOperations.where('aggregateId').equals('k1').filter((op) => op.type === 'markPayment').count()).toBe(1)
  })

  it('PAY-02 a turn already recorded keeps its old amount on the member screen after a price change', async () => {
    await seedTurn(20000)
    signInAs(ALI)
    open('/kameti/k1/contributor', '/kameti/:id/contributor', <ContributorKametiScreen />)
    expect(await screen.findByRole('heading', { name: 'Pay Rs 10,000' })).toBeInTheDocument()
  })

  it('PAY-03 a member cannot open the Manager payments screen', async () => {
    await seedTurn(10000)
    signInAs(ALI)
    open('/kameti/k1/payments', '/kameti/:id/payments', <PaymentsScreen />)
    expect(await screen.findByText('You don’t have a seat here')).toBeInTheDocument()
  })
})

describe('JOI — invite preview', () => {
  const join = () => open('/join/token-1234', '/join/:id', <JoinKametiScreen />)

  it('JOI-01 a full Kameti cannot be joined', async () => {
    signInAs('stranger')
    invite.result = kameti()
    join()
    expect(await screen.findByRole('heading', { name: 'Every seat is taken' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Join' })).not.toBeInTheDocument()
  })

  it('JOI-02 a dead link says so', async () => {
    invite.result = undefined
    join()
    expect(await screen.findByRole('heading', { name: 'This invite doesn’t work any more' })).toBeInTheDocument()
  })

  it('JOI-03 a started Kameti says so', async () => {
    invite.result = 'started'
    join()
    expect(await screen.findByRole('heading', { name: 'This Kameti has already started' })).toBeInTheDocument()
  })
})

describe('AUTH — route guard', () => {
  it('AUTH-01 a signed-out visitor sees no protected content', () => {
    useAuthStore.setState({ status: 'signed-out', uid: null })
    open('/dashboard', '/dashboard', <RouteGuard><p>Private</p></RouteGuard>)
    expect(screen.queryByText('Private')).not.toBeInTheDocument()
  })
})

describe('EDT — editing while a newer value arrives', () => {
  it('EDT-01 saving a new name does not send back the old amount', async () => {
    await database.kametis.put(kameti())
    open('/kameti/k1/edit', '/kameti/:id/edit', <EditKametiScreen />)
    const name = await screen.findByLabelText('Name')
    await database.kametis.put(kameti({ amount: 20000 }))
    await new Promise((resolve) => setTimeout(resolve, 100)) // let the live query deliver it
    await userEvent.clear(name)
    await userEvent.type(name, 'Renamed')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Somewhere else')
    expect(await database.kametis.get('k1')).toMatchObject({ name: 'Renamed', amount: 20000 })
  })
})
