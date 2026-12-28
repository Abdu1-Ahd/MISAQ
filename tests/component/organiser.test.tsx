// The organiser's screens: Got it, Remove, Delete, and the sheet before the start.
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../src/components'
import { database } from '../../src/core/db/database'
import { seedMockData } from '../../src/core/mock/seed'
import { useSyncStore } from '../../src/core/sync/syncStore'
import { useAuthStore } from '../../src/features/auth/authStore'
import ManagerKametiScreen from '../../src/features/kameti-manager-view/ManagerKametiScreen'
import MembersScreen from '../../src/features/kameti-manager-view/MembersScreen'

vi.mock('../../src/core/config/env', () => ({ isMockMode: true }))

const GULSHAN = 'mock-gulshan-family'
const BAHRIA = 'mock-bahria-savings'

beforeAll(() => {
  // jsdom has neither.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

beforeEach(async () => {
  await Promise.all(database.tables.map((table) => table.clear()))
  const stored = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value), removeItem: (key: string) => void stored.delete(key) })
  await seedMockData()
  useAuthStore.setState({ status: 'signed-in', uid: 'mock-user', profileReady: true })
})
afterEach(() => vi.restoreAllMocks())

const app = (path: string) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/kameti/:id/manager" element={<ManagerKametiScreen />} />
          <Route path="/kameti/:id/members" element={<MembersScreen />} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )

it('Got it marks the person paid, and Undo puts them back', async () => {
  app(`/kameti/${GULSHAN}/manager`)
  await userEvent.click(await screen.findByRole('button', { name: 'Hamza, pending. Got it' }))
  expect(await screen.findByText('✓ Hamza paid')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Hamza, pending. Got it' })).toBeNull())
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(await screen.findByRole('button', { name: 'Hamza, pending. Got it' })).toBeInTheDocument()
})

it('with everyone paid it says so, names who is next and drops Remind', async () => {
  app(`/kameti/${GULSHAN}/manager`)
  await userEvent.click(await screen.findByRole('button', { name: 'Hamza, pending. Got it' }))
  // Two people marked one after the other, as a person would: taps within 600 ms count once.
  await new Promise((done) => setTimeout(done, 650))
  await userEvent.click(await screen.findByRole('button', { name: 'Iqra, pending. Got it' }))
  expect(await screen.findByText('all paid')).toBeInTheDocument()
  expect(screen.getByText(/^Next is \w+, /)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Remind' })).toBeNull()
})

it('the options lead to the other screens', async () => {
  app(`/kameti/${GULSHAN}/manager`)
  await userEvent.click(await screen.findByRole('button', { name: 'More options' }))
  const links = within(screen.getByRole('dialog')).getAllByRole('link')
  expect(links.map((link) => link.getAttribute('href'))).toEqual(['members', 'payments', 'history', 'edit'].map((end) => `/kameti/${GULSHAN}/${end}`))
})

it('Remove asks first, keeps them on "Keep", and takes them out on "Remove"', async () => {
  const before = (await database.kametis.get(BAHRIA))!
  const member = before.memberOrder.find((id) => id !== before.managerId)!
  const name = before.memberNames![member]!
  app(`/kameti/${BAHRIA}/members?person=${member}`)
  await userEvent.click(await screen.findByRole('button', { name: `Remove ${name}` }))
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: `Keep ${name}` }))
  expect((await database.kametis.get(BAHRIA))!.memberIds).toContain(member)
  await userEvent.click(screen.getByRole('button', { name: `Remove ${name}` }))
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }))
  await waitFor(async () => expect((await database.kametis.get(BAHRIA))!.memberIds).not.toContain(member))
})

it('before the start it counts open seats, and Delete asks first', async () => {
  const { memberCap, memberIds, name } = (await database.kametis.get(BAHRIA))!
  app(`/kameti/${BAHRIA}/members`)
  expect(await screen.findByRole('link', { name: `Invite ${memberCap - memberIds.length}` })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: `Start with ${memberIds.length}` })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Delete Kameti' }))
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Keep it' }))
  expect(await database.kametis.get(BAHRIA)).toBeDefined()
  await userEvent.click(screen.getByRole('button', { name: 'Delete Kameti' }))
  expect(screen.getByRole('dialog')).toHaveTextContent(`Delete ${name}?`)
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
  await waitFor(async () => expect(await database.kametis.get(BAHRIA)).toBeUndefined())
})

it('before the server has answered, a Kameti not on this phone yet is loading, not "no seat"', async () => {
  useSyncStore.setState({ awaitingServer: true })
  app('/kameti/not-here-yet/manager')
  // Past the phone's own read. The loading screen is swapped for another on the way, so it is looked up afresh.
  await new Promise((done) => setTimeout(done, 150))
  expect(screen.getByText('Opening your Kametis')).toBeInTheDocument()
  expect(screen.queryByText('You don’t have a seat here')).toBeNull()
  act(() => useSyncStore.setState({ awaitingServer: false }))
  expect(await screen.findByText('You don’t have a seat here')).toBeInTheDocument()
})

it('a double tap on Got it marks one person, not the next one too', async () => {
  app(`/kameti/${GULSHAN}/manager`)
  const first = await screen.findByRole('button', { name: 'Hamza, pending. Got it' })
  await userEvent.click(first)
  await userEvent.click(screen.getByRole('button', { name: 'Iqra, pending. Got it' }))
  expect(await screen.findByText('✓ Hamza paid')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Hamza, pending. Got it' })).toBeNull())
  expect(screen.getByRole('button', { name: 'Iqra, pending. Got it' })).toBeInTheDocument()
})
