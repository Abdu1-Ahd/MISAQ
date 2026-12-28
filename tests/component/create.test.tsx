// Add a Kameti: New and Running, then the turn order and past months.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../src/components'
import { database } from '../../src/core/db/database'
import { useAuthStore } from '../../src/features/auth/authStore'
import CreateKametiScreen from '../../src/features/kameti-create/CreateKametiScreen'
import MembersScreen from '../../src/features/kameti-manager-view/MembersScreen'
import StartScreen from '../../src/features/kameti-manager-view/StartScreen'
import type { Kameti } from '../../src/types/kameti'
import type { UserId } from '../../src/types/common'

vi.mock('../../src/core/config/env', () => ({ isMockMode: true }))

beforeAll(() => {
  // jsdom has neither.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

const ME = 'me' as UserId
beforeEach(async () => {
  await Promise.all(database.tables.map((table) => table.clear()))
  const stored = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value), removeItem: (key: string) => void stored.delete(key) })
  useAuthStore.setState({ status: 'signed-in', uid: ME, profileReady: true })
})
afterEach(() => vi.unstubAllGlobals())

function Address() {
  const { pathname, search } = useLocation()
  return <p data-testid="address">{pathname + search}</p>
}

const open = (path: string) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/kameti/create" element={<CreateKametiScreen />} />
          <Route path="/kameti/:id/members" element={<MembersScreen />} />
          <Route path="/kameti/:id/start" element={<StartScreen />} />
          <Route path="*" element={null} />
        </Routes>
        <Address />
      </MemoryRouter>
    </ToastProvider>,
  )

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))

it('New: three steps, then the ready screen with the open seats', async () => {
  open('/kameti/create')
  await userEvent.type(screen.getByLabelText('Name'), 'Gulshan')
  await click('Next')
  expect(screen.getByText('each turn')).toBeInTheDocument()
  await click('Next')
  expect(screen.getByText('goes to one person each turn')).toBeInTheDocument()
  await click('Create')
  expect(await screen.findByRole('heading', { name: 'Gulshan is ready' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Invite 9' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Later' })).toBeInTheDocument()
  expect((await database.kametis.toArray())[0]).not.toHaveProperty('firstTurnDate')
})

it('Running: the pot must divide, and the first turn date is saved after the Kameti', async () => {
  open('/kameti/create')
  await userEvent.click(screen.getByRole('radio', { name: /Running/ }))
  await userEvent.type(screen.getByLabelText('Name'), 'Gulshan')
  await click('Next')
  for (let at = 0; at < 7; at += 1) await click('Fewer members')
  expect(screen.getByText('Rs 1,00,000 can’t be shared equally by 3 people.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  await userEvent.clear(screen.getByLabelText('Total pot'))
  await userEvent.type(screen.getByLabelText('Total pot'), '30000')
  await click('Next')
  expect(screen.getByText('0 of 3')).toBeInTheDocument()
  await click('Create')
  await waitFor(async () => expect((await database.kametis.toArray())[0]?.firstTurnDate).toBeTruthy())
  expect((await database.syncOperations.toCollection().sortBy('createdAt')).map((operation) => operation.type)).toEqual(['createKameti', 'updateKameti'])
  // Nobody else has joined, so the turns cannot be set yet.
  expect(await screen.findByRole('heading', { name: 'Gulshan is ready' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Set the turns' })).toBeNull()
})

const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString()
const full = (): Kameti => ({
  id: 'run' as Kameti['id'], name: 'Office', managerId: ME, amount: 10000, frequencyValue: 1, frequencyUnit: 'weeks', memberCap: 3,
  memberIds: [ME, 'ali' as UserId, 'sara' as UserId], memberOrder: [ME, 'ali' as UserId, 'sara' as UserId], memberNames: { me: 'Zara', ali: 'Ali', sara: 'Sara' },
  status: 'processing', firstTurnDate: day(8), updatedAt: day(8), createdAt: day(8), version: 2, schemaVersion: 1,
})

it('Running: turn order, past turns, this turn, then Start with who had paid', async () => {
  await database.kametis.put(full())
  const view = open('/kameti/run/start')
  expect(await screen.findByRole('heading', { name: 'Turn order' })).toBeInTheDocument()
  expect(screen.getByText('Got it')).toBeInTheDocument()
  await click('Next')
  expect(screen.getByRole('heading', { name: 'Everyone marked paid' })).toBeInTheDocument()
  await click(/Your turn/)
  await click('Ali paid')
  await click('Done')
  await click('All correct')
  await click('Sara paid')
  // A reload keeps the ticks.
  view.unmount()
  open('/kameti/run/start?step=now')
  expect(await screen.findByRole('button', { name: 'Sara paid' })).toHaveAttribute('aria-pressed', 'true')
  await click('Add Kameti')
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add Kameti' }))
  await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('/kameti/run/manager'))
  const periods = await database.periods.orderBy('periodIndex').toArray()
  expect(periods.map((period) => Object.entries(period.payments).filter(([, record]) => record.status === 'paid').map(([uid]) => uid).sort())).toEqual([['me', 'sara'], ['sara']])
  expect((await database.kametis.get('run' as Kameti['id']))?.status).toBe('active')
})

const fresh = (): Kameti => ({ ...full(), firstTurnDate: undefined })

it('Start: a first turn over a year away is refused, and the year is shown', async () => {
  await database.kametis.put(fresh())
  open('/kameti/run/start')
  const field = await screen.findByLabelText('Change first turn date')
  fireEvent.change(field, { target: { value: `${new Date().getFullYear() + 3}-01-05` } })
  expect(screen.getByText(/within a year/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled()
  expect(screen.getByText(new RegExp(`5 January ${new Date().getFullYear() + 3}, then every`))).toBeInTheDocument()
})

it('Start: a damaged saved date is dropped, not a crash', async () => {
  await database.kametis.put(fresh())
  localStorage.setItem('misaq:running:run', JSON.stringify({ day: '20245-01-01', changed: {} }))
  open('/kameti/run/start')
  expect(await screen.findByRole('button', { name: 'Start' })).toBeEnabled()
})
