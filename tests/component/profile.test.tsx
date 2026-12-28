// Profile: pictures, saving, and the Sign out and Delete questions.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../src/components'
import { database } from '../../src/core/db/database'
import { AppError } from '../../src/core/errors/AppError'
import { useAuthStore } from '../../src/features/auth/authStore'
import ProfileScreen from '../../src/features/profile/ProfileScreen'
import type { UserProfile } from '../../src/types/user'
import type { UserId } from '../../src/types/common'

vi.mock('../../src/core/config/env', () => ({ isMockMode: true }))
const account = vi.hoisted(() => ({ password: false }))
vi.mock('../../src/core/repository/authService', async (original) => ({
  ...(await original<typeof import('../../src/core/repository/authService')>()),
  usesPassword: async () => account.password,
}))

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
const { signOut, deleteAccount } = useAuthStore.getState()
const me: UserProfile = { id: ME, displayName: 'Ayesha Khan', email: 'a@x.pk', phone: '+923001234567', onboardingComplete: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }

beforeEach(async () => {
  await Promise.all(database.tables.map((table) => table.clear()))
  await database.users.put(me)
  account.password = false
  useAuthStore.setState({ status: 'signed-in', uid: ME, profileReady: true, signOut: vi.fn(), deleteAccount })
})
afterEach(() => useAuthStore.setState({ signOut, deleteAccount }))

const open = async () => {
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/profile']}>
        <Routes>
          <Route path="/profile" element={<ProfileScreen />} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  )
  await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Ayesha Khan'))
}

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const saved = () => database.users.get(ME)
const rung = () => screen.queryAllByRole('button', { name: /^Picture/, pressed: true })

it('saves a picture from the row with the name and number, and shares the number', async () => {
  await open()
  expect(screen.getAllByRole('button', { name: /^Picture/ })).toHaveLength(6)
  expect(rung()).toHaveLength(0)
  expect(screen.getByText('Only people in your Kameti see it')).toBeInTheDocument()
  await click('Picture 2')
  await userEvent.type(screen.getByLabelText('Name'), ' Ali')
  await click('Save')
  expect(await screen.findByText('elsewhere')).toBeInTheDocument()
  expect(await saved()).toMatchObject({ displayName: 'Ayesha Khan Ali', picture: 'sara', phoneShared: true })
})

it('Change picture saves only the picture and keeps what was typed; Back drops the choice', async () => {
  await open()
  await userEvent.type(screen.getByLabelText('Name'), ' Ali')
  await click('Change picture')
  expect(screen.getAllByRole('button', { name: /^Picture/ })).toHaveLength(12)
  expect(screen.getByRole('button', { name: 'Save picture' })).toBeDisabled()
  await click('Picture 3')
  await click('Back')
  await click('Change picture')
  expect(rung()).toHaveLength(0)
  await click('Picture 12')
  await click('Save picture')
  expect(await screen.findByLabelText('Name')).toHaveValue('Ayesha Khan Ali')
  // Outside the six in the row, so none of them is ringed.
  expect(rung()).toHaveLength(0)
  expect(await saved()).toMatchObject({ displayName: 'Ayesha Khan', picture: 'tariq' })
})

it('Sign out asks first, and warns when changes are still unsent', async () => {
  await open()
  await click('Sign out')
  const dialog = await screen.findByRole('dialog')
  expect(dialog).toHaveTextContent('Your Kametis stay safe')
  await click('Stay signed in')
  expect(useAuthStore.getState().signOut).not.toHaveBeenCalled()
  await click('Change picture')
  await click('Picture 1')
  await click('Save picture')
  await screen.findByLabelText('Name')
  await click('Sign out')
  expect(await screen.findByRole('dialog')).toHaveTextContent('1 change has not been saved online. Signing out deletes it.')
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out' }))
  expect(useAuthStore.getState().signOut).toHaveBeenCalledOnce()
})

it('Delete: a wrong password is explained in the question, and it waits while deleting', async () => {
  account.password = true
  let finish = () => {}
  const attempts = vi
    .fn()
    .mockRejectedValueOnce(new AppError('unknown', 'no', { cause: { code: 'auth/wrong-password' } }))
    .mockImplementationOnce(() => new Promise<void>((done) => (finish = done)))
  useAuthStore.setState({ deleteAccount: attempts })
  await open()
  await click('Delete account')
  const dialog = await screen.findByRole('dialog')
  const confirm = within(dialog).getByRole('button', { name: 'Delete account' })
  await userEvent.type(within(dialog).getByLabelText('Password'), 'bad')
  await userEvent.click(confirm)
  expect(await within(dialog).findByText('That password is wrong. Your account was not deleted.')).toBeInTheDocument()
  await userEvent.click(within(dialog).getByRole('button', { name: /Delete account/ }))
  expect(within(dialog).getByRole('button', { name: 'Keep my account' })).toBeDisabled()
  finish()
})
