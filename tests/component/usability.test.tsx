import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialog, ToastProvider, useToast } from '../../src/components'
import { useScreenChange } from '../../src/app/useScreenChange'
import { database } from '../../src/core/db/database'
import { seedMockData } from '../../src/core/mock/seed'
import { periodRepository } from '../../src/core/repository/periodRepository'
import { useAuthStore } from '../../src/features/auth/authStore'
import TurnsScreen from '../../src/features/kameti-contributor-view/TurnsScreen'
import ContributorKametiScreen from '../../src/features/kameti-contributor-view/ContributorKametiScreen'
import CreateKametiScreen from '../../src/features/kameti-create/CreateKametiScreen'
import HomeScreen from '../../src/features/dashboard/HomeScreen'
import InviteScreen from '../../src/features/kameti-manager-view/InviteScreen'
import MembersScreen from '../../src/features/kameti-manager-view/MembersScreen'
import PaymentsScreen from '../../src/features/kameti-manager-view/PaymentsScreen'
import StartScreen from '../../src/features/kameti-manager-view/StartScreen'

const invites = vi.hoisted(() => ({ inviteToken: vi.fn(), replaceInvite: vi.fn() }))
vi.mock('../../src/core/config/env', () => ({ isMockMode: true }))
vi.mock('../../src/core/repository/inviteService', () => invites)

beforeAll(() => {
  // jsdom has neither.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  window.scrollTo = vi.fn()
})

beforeEach(async () => {
  await Promise.all(database.tables.map((table) => table.clear()))
  // Node's own localStorage shadows jsdom's and is undefined.
  const stored = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value), removeItem: (key: string) => void stored.delete(key) })
  await seedMockData()
  useAuthStore.setState({ status: 'signed-in', uid: 'mock-user', profileReady: true })
  invites.inviteToken.mockReset().mockResolvedValue('token-1')
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function Changes() {
  useScreenChange()
  return null
}
function GoBack() {
  const navigate = useNavigate()
  return (
    <>
      <button type="button" onClick={() => navigate(-1)}>phone back</button>
      <button type="button" onClick={() => navigate(1)}>browser forward</button>
    </>
  )
}
const show = (path: string | { pathname: string; state: unknown }, route: string, element: ReactNode) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Changes />
        <Routes>
          <Route path={route} element={element} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
        <GoBack />
      </MemoryRouter>
    </ToastProvider>,
  )

const start = () => show('/kameti/mock-bahria-savings/start', '/kameti/:id/start', <StartScreen />)

it('Start asks first', async () => {
  start()
  await userEvent.click(await screen.findByRole('button', { name: 'Start' }))
  const dialog = screen.getByRole('dialog')
  // Not everyone has joined, so it says what each turn will pay out.
  const { memberOrder, memberCap, amount } = (await database.kametis.get('mock-bahria-savings'))!
  expect(dialog).toHaveTextContent(`${memberOrder.length} × ${amount.toLocaleString('en-IN')} = Rs ${(amount * memberOrder.length).toLocaleString('en-IN')}`)
  expect(dialog).toHaveTextContent(`With ${memberCap} people it is Rs ${(amount * memberCap).toLocaleString('en-IN')}.`)
  expect((await database.kametis.get('mock-bahria-savings'))!.status).toBe('processing')
  await userEvent.click(within(dialog).getByRole('button', { name: `Start with ${memberOrder.length}` }))
  await waitFor(async () => expect((await database.kametis.get('mock-bahria-savings'))!.status).toBe('active'))
})

it('one choice moves the last person first, and the order survives leaving the screen', async () => {
  const first = start()
  const rows = await screen.findAllByRole('listitem')
  const selects = screen.getAllByRole('combobox', { name: /^Position of / })
  const last = selects.at(-1)!.getAttribute('aria-label')!.replace('Position of ', '')
  await userEvent.selectOptions(selects.at(-1)!, '1')
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(last)
  expect(screen.getAllByRole('listitem')).toHaveLength(rows.length)
  first.unmount()
  start()
  expect((await screen.findAllByRole('listitem'))[0]).toHaveTextContent(last)
})

const invite = () => show('/kameti/mock-bahria-savings/invite', '/kameti/:id/invite', <InviteScreen />)

it('Invite shows the short code and says when the link is copied', async () => {
  const user = userEvent.setup()
  invites.inviteToken.mockResolvedValue('K7MP4RTX')
  invite()
  expect(await screen.findByTestId('invite-code')).toHaveTextContent('K7MP-4RTX')
  const message = decodeURIComponent(screen.getByRole('link', { name: 'WhatsApp' }).getAttribute('href')!)
  expect(message).toMatch(/\/join\/K7MP4RTX\nOr type the code K7MP-4RTX$/)
  await user.click(screen.getByRole('button', { name: 'Copy' }))
  expect(await screen.findByText('Link copied')).toBeInTheDocument()
})

it('Invite tries again when the phone is back online', async () => {
  invites.inviteToken.mockRejectedValueOnce(new Error('offline'))
  invite()
  await screen.findByText(/Could not get the link/)
  const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  act(() => void window.dispatchEvent(new Event('offline')))
  onLine.mockReturnValue(true)
  act(() => void window.dispatchEvent(new Event('online')))
  expect(await screen.findByText(/\/join\/token-1$/)).toBeInTheDocument()
})

it.each([
  ['Home', '/dashboard', '/dashboard', <HomeScreen key="HomeScreen" />],
  ['Office Kameti', '/kameti/mock-office-kameti/turns', '/kameti/:id/turns', <TurnsScreen key="TurnsScreen" />],
  ['Name your Kameti', '/kameti/create', '/kameti/create', <CreateKametiScreen key="CreateKametiScreen" />],
  ['Members', '/kameti/mock-gulshan-family/members', '/kameti/:id/members', <MembersScreen key="MembersScreen" />],
])('the %s screen has an h1, takes the title and starts at the top', async (name, path, route, element) => {
  show(path, route, element)
  const heading = await screen.findByRole('heading', { level: 1, name })
  await waitFor(() => expect(document.title).toBe(`${name} · MISAQ`))
  // The name field keeps its autofocus; elsewhere the heading is read out.
  if (name !== 'Name your Kameti') expect(heading).toHaveFocus()
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
})

it('phone Back in Create goes back one step and keeps the entries', async () => {
  show('/kameti/create', '/kameti/create', <CreateKametiScreen />)
  await userEvent.type(screen.getByLabelText('Name'), 'Family')
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  await userEvent.click(screen.getByRole('button', { name: 'phone back' }))
  expect(screen.getByRole('heading', { name: 'Each member pays' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByLabelText('Name')).toHaveValue('Family')
})

it('a reloaded Create stays on the name step while the name is typed', async () => {
  show({ pathname: '/kameti/create', state: { step: 2, wizard: 'before-reload' } }, '/kameti/create', <CreateKametiScreen />)
  await userEvent.type(screen.getByLabelText('Name'), 'Family')
  expect(screen.getByLabelText('Name')).toBeInTheDocument()
})

it('browser Forward does not get past a bad amount', async () => {
  show('/kameti/create', '/kameti/create', <CreateKametiScreen />)
  await userEvent.type(screen.getByLabelText('Name'), 'Family')
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  await userEvent.click(screen.getByRole('button', { name: 'phone back' }))
  await userEvent.click(screen.getByText('Other'))
  await userEvent.clear(screen.getByLabelText('Amount'))
  await userEvent.click(screen.getByRole('button', { name: 'browser forward' }))
  expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled()
})

function Toasts() {
  const toast = useToast()
  return (
    <>
      <button type="button" onClick={() => toast({ message: 'first' })}>one</button>
      <button type="button" onClick={() => toast({ message: 'second', action: { label: 'Undo', onClick: () => {} } })}>two</button>
    </>
  )
}

it('shows one toast at a time and keeps an Undo for 8 seconds', () => {
  vi.useFakeTimers()
  render(<ToastProvider><Toasts /></ToastProvider>)
  fireEvent.click(screen.getByText('one'))
  fireEvent.click(screen.getByText('two'))
  expect(screen.queryByText('first')).toBeNull()
  act(() => void vi.advanceTimersByTime(7_900))
  expect(screen.getByText('second')).toBeInTheDocument()
  act(() => void vi.advanceTimersByTime(200))
  expect(screen.queryByText('second')).toBeNull()
})

it('says so when Undo fails', async () => {
  show('/kameti/mock-gulshan-family/payments', '/kameti/:id/payments', <PaymentsScreen />)
  await userEvent.click(await screen.findByRole('button', { name: /^Hamza, pending/ }))
  await screen.findByRole('button', { name: 'Undo' })
  vi.spyOn(periodRepository, 'setPayment').mockRejectedValueOnce(new Error('no'))
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(await screen.findByText('Not undone. Try again.')).toBeInTheDocument()
})

it('the confirm message is linked to the dialog', () => {
  render(<ConfirmDialog open title="Sure?" message="It cannot be undone." confirmLabel="Yes" onConfirm={() => {}} onCancel={() => {}} />)
  expect(screen.getByRole('dialog')).toHaveAccessibleDescription('It cannot be undone.')
})

it('tells a member what they get', async () => {
  show('/kameti/mock-office-kameti/contributor', '/kameti/:id/contributor', <ContributorKametiScreen />)
  expect(await screen.findByText(/^You get Rs |^It is your turn$|^You had your turn on /)).toBeInTheDocument()
})
