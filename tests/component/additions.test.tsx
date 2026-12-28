import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../src/components'
import { database } from '../../src/core/db/database'
import { seedMockData } from '../../src/core/mock/seed'
import { useAuthStore } from '../../src/features/auth/authStore'
import HistoryScreen from '../../src/features/kameti-manager-view/HistoryScreen'
import MembersScreen from '../../src/features/kameti-manager-view/MembersScreen'
import PaymentsScreen from '../../src/features/kameti-manager-view/PaymentsScreen'
import ProfileScreen from '../../src/features/profile/ProfileScreen'

vi.mock('../../src/core/config/env', () => ({ isMockMode: true }))

const GULSHAN = 'mock-gulshan-family'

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

const show = (path: string, route: string, element: ReactNode) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={element} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )

const payments = () => show(`/kameti/${GULSHAN}/payments`, '/kameti/:id/payments', <PaymentsScreen />)

it('Payments: a WhatsApp reminder names who is still due, and no phone number', async () => {
  payments()
  const link = await screen.findByRole('link', { name: 'Remind' })
  expect(link.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\?text=/)
  const text = decodeURIComponent(link.getAttribute('href')!.split('text=')[1]!)
  expect(text).toMatch(/^\w+: 8 of 10 paid\. Still due: Hamza, Iqra\.$/)
})

it('Payments: no reminder when everyone has paid', async () => {
  await database.periods.where('kametiId').equals(GULSHAN).modify((period) => {
    for (const record of Object.values(period.payments)) record.status = 'paid'
  })
  payments()
  await screen.findByText('10 of 10 paid')
  expect(screen.queryByRole('link', { name: 'Remind' })).toBeNull()
})

it('Members: after Start each person shows the date of their turn', async () => {
  show(`/kameti/${GULSHAN}/members`, '/kameti/:id/members', <MembersScreen />)
  const rows = await screen.findAllByRole('listitem')
  expect(rows).toHaveLength(10)
  for (const row of rows) expect(row.textContent).toMatch(/Turn 15 [A-Z][a-z]{2}/)
})

it('History: a turn opens to who paid, who is pending and the changes, and still leads to its payments', async () => {
  await database.periods.where('kametiId').equals(GULSHAN).and((period) => period.periodIndex === 0).modify((period) => {
    period.history = [{ uid: 'member-ali' as never, status: 'paid', at: period.startDate, by: 'mock-user' as never }]
  })
  show(`/kameti/${GULSHAN}/history`, '/kameti/:id/history', <HistoryScreen />)
  const turns = await screen.findAllByRole('group')
  const oldest = turns.at(-1)!
  await userEvent.click(oldest.querySelector('summary')!)
  expect(within(oldest).getByText('10 of 10 paid')).toBeTruthy()
  expect(within(oldest).queryByRole('heading', { name: 'Still due' })).toBeNull()
  expect(oldest.textContent).toMatch(/Ali marked Paid/)
  expect(within(oldest).getByRole('link', { name: /paid\. Open$/ }).getAttribute('href')).toBe(`/kameti/${GULSHAN}/payments?turn=0`)
  const newest = turns[0]!
  await userEvent.click(newest.querySelector('summary')!)
  const due = within(newest).getByRole('heading', { name: 'Still due' }).parentElement!
  expect(within(due).getAllByRole('listitem').map((row) => row.textContent)).toEqual([expect.stringContaining('Hamza'), expect.stringContaining('Iqra')])
  expect(within(newest).getByText('No changes recorded.')).toBeTruthy()
})

const profile = () => show('/profile', '/profile', <ProfileScreen />)

it('Profile: deleting is explained away while a Kameti is unfinished', async () => {
  profile()
  await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }))
  expect((await screen.findByRole('alert')).textContent).toMatch(/has not finished/)
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('Profile: with nothing unfinished it asks first, then removes this person', async () => {
  await database.kametis.filter((kameti) => kameti.status !== 'completed').delete()
  profile()
  await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }))
  const dialog = await screen.findByRole('dialog')
  expect(dialog.textContent).toMatch(/keep your name/)
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete account' }))
  await waitFor(() => expect(useAuthStore.getState().status).toBe('signed-out'))
  expect(await database.users.count()).toBe(0)
})
