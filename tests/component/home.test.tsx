import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { database } from '../../src/core/db/database'
import { seedMockData } from '../../src/core/mock/seed'
import { useAuthStore } from '../../src/features/auth/authStore'
import HomeScreen from '../../src/features/dashboard/HomeScreen'

vi.mock('../../src/core/config/env', () => ({ isMockMode: true }))

beforeEach(async () => {
  await Promise.all(database.tables.map((table) => table.clear()))
  // Node's own localStorage shadows jsdom's and is undefined.
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
  await seedMockData()
  useAuthStore.setState({ status: 'signed-in', uid: 'mock-user', profileReady: true })
})

function Where() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <output aria-label="address">{pathname + search}</output>
      <button type="button" onClick={() => navigate(-1)}>phone back</button>
    </>
  )
}

const open = async (path = '/dashboard') => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dashboard" element={<HomeScreen />} />
        <Route path="*" element={<p>Another screen</p>} />
      </Routes>
      <Where />
    </MemoryRouter>,
  )
  await screen.findAllByText('Office Kameti')
}
const address = () => screen.getByRole('status', { name: 'address' }).textContent

it('shows the Kameti where my turn comes soonest, with both lists', async () => {
  await open()
  expect(screen.getByRole('heading', { level: 2, name: 'Office Kameti' })).toBeInTheDocument()
  expect(screen.getByText('until your turn')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'I manage' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Gulshan Family.*8 of 10 paid.*2 due/ })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Family Kameti.*Your turn in/ })).toBeInTheDocument()
})

it('opens and closes the whole list from the handle, by tap or keyboard', async () => {
  await open()
  await userEvent.click(screen.getByRole('button', { name: 'Show the whole list' }))
  expect(screen.queryByRole('heading', { level: 2, name: 'Office Kameti' })).toBeNull()
  const back = screen.getByRole('button', { name: 'Show the circle' })
  back.focus()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByRole('heading', { level: 2, name: 'Office Kameti' })).toBeInTheDocument()
})

it('keeps finished Kametis in the archive at the end of the list', async () => {
  await open()
  expect(screen.queryByText('Eid Kameti')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Archive (2)' }))
  expect(screen.getByRole('link', { name: /Eid Kameti.*Finished/ })).toBeInTheDocument()
  // Only the one I organise can be started again.
  expect(screen.getByRole('link', { name: 'Start School Kameti again' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Start Eid Kameti again' })).toBeNull()
})

it('brings a tapped person forward with their turn and number, and Back goes Home', async () => {
  await open()
  await userEvent.click(screen.getByRole('button', { name: 'Ali' }))
  expect(await screen.findByRole('heading', { level: 2, name: 'Ali' })).toBeInTheDocument()
  expect(screen.getByText(/^Turn: 15 /)).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: 'Call Ali' })).toHaveAttribute('href', 'tel:+923000000000')
  expect(screen.getByText('0300 0000000')).toBeInTheDocument()
  expect(screen.getByText(/^Also with you in .*Gulshan Family/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'phone back' }))
  expect(await screen.findByRole('heading', { name: 'I manage' })).toBeInTheDocument()
})

it('moves to the next person with the arrow keys or a swipe', async () => {
  await open('/dashboard?kameti=mock-office-kameti&person=member-ali')
  const circle = await screen.findByTestId('turning-circle')
  fireEvent.keyDown(circle, { key: 'ArrowRight' })
  expect(address()).toContain('person=member-usman')
  fireEvent.pointerDown(circle, { clientX: 100 })
  fireEvent.pointerUp(circle, { clientX: 200 })
  expect(address()).toContain('person=member-ali')
  // Alt and an arrow is the browser's Back, and an open question must keep asking about the same person.
  fireEvent.keyDown(circle, { key: 'ArrowRight', altKey: true })
  const dialog = document.body.appendChild(document.createElement('dialog'))
  dialog.open = true
  fireEvent.keyDown(circle, { key: 'ArrowRight' })
  dialog.remove()
  expect(address()).toContain('person=member-ali')
})

it('leaves the number out when the person has not shared one', async () => {
  await database.contacts.delete(['mock-office-kameti', 'member-ali'])
  await open('/dashboard?kameti=mock-office-kameti&person=member-ali')
  await screen.findByRole('heading', { level: 2, name: 'Ali' })
  expect(screen.queryByRole('link', { name: /Call/ })).toBeNull()
})

it('counts the people who do not fit, and opens All turns for them', async () => {
  await open()
  const more = screen.getByRole('button', { name: /more people/ })
  expect(more).toHaveTextContent('+3')
  await userEvent.click(more)
  expect(address()).toBe('/kameti/mock-office-kameti/turns')
})

it('welcomes someone with no Kameti yet', async () => {
  await database.kametis.clear()
  render(
    <MemoryRouter>
      <HomeScreen />
    </MemoryRouter>,
  )
  expect(await screen.findByRole('heading', { level: 1, name: 'Welcome, Hamza' })).toBeInTheDocument()
  const add = screen.getByRole('link', { name: /Add a Kameti/ })
  expect(within(add).getByText('New or already running')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('link', { name: /Join with an invite/ })).toHaveAttribute('href', '/join'))
})

it('opens the archive for someone whose Kametis are all finished', async () => {
  const open = await database.kametis.filter((kameti) => kameti.name !== 'Eid Kameti').primaryKeys()
  await database.kametis.bulkDelete(open)
  render(
    <MemoryRouter>
      <HomeScreen />
    </MemoryRouter>,
  )
  await userEvent.click(await screen.findByRole('button', { name: /Archive \(1\)/ }))
  expect(screen.getByText('Eid Kameti')).toBeInTheDocument()
})
