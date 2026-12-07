import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { RouteGuard } from '../../src/app/RouteGuard'
import OnboardingScreen from '../../src/features/auth/OnboardingScreen'
import { useAuthStore } from '../../src/features/auth/authStore'

// A real (not mock-mode) first sign-in, whatever the local .env says.
vi.mock('../../src/core/config/env', () => ({ isMockMode: false }))
vi.mock('../../src/core/repository/authService', () => ({ currentEmail: async () => 'new@example.com' }))

it('returns a first-time user to the invite after onboarding', async () => {
  useAuthStore.setState({ status: 'signed-in', uid: 'new-user', profileReady: true, onboardingComplete: null })
  render(
    <MemoryRouter initialEntries={['/join/invite-123']}>
      <Routes>
        <Route path="/join/:id" element={<RouteGuard><p>Invite screen</p></RouteGuard>} />
        <Route path="/onboarding" element={<RouteGuard><OnboardingScreen /></RouteGuard>} />
        <Route path="/dashboard" element={<p>Home screen</p>} />
      </Routes>
    </MemoryRouter>,
  )
  await userEvent.type(await screen.findByLabelText('Name'), 'Sara Khan')
  await userEvent.type(screen.getByLabelText('Mobile'), '03001234567')
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByText('Invite screen')).toBeInTheDocument()
})
