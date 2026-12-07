import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { EmptyState } from '../../src/components/feedback/EmptyState'
import { InlineError } from '../../src/components/feedback/InlineError'
import { OfflineBanner, OfflinePill } from '../../src/components/feedback/OfflineBanner'
import { SyncStateBadge } from '../../src/components/feedback/SyncStateBadge'
import { ToastProvider, useToast } from '../../src/components/feedback/Toast'

function ToastTrigger() {
  const showToast = useToast()
  return <button type="button" onClick={() => showToast({ message: 'Payment saved', tone: 'success' })}>Trigger</button>
}

describe('Toast', () => {
  it('renders a toast through the provider', async () => {
    render(<ToastProvider><ToastTrigger /></ToastProvider>)
    await userEvent.click(screen.getByRole('button', { name: 'Trigger' }))
    expect(screen.getByText('Payment saved')).toBeInTheDocument()
  })
})

describe('OfflineBanner / OfflinePill', () => {
  it('shows the offline-ready state when offline', () => {
    render(<OfflineBanner online={false} />)
    expect(screen.getByRole('status')).toHaveTextContent(/offline/i)
  })
  it('shows pending-sync count while online', () => {
    render(<OfflineBanner online pendingCount={2} />)
    expect(screen.getByRole('status')).toHaveTextContent(/2/)
  })
  it('renders nothing while online with no pending changes', () => {
    const { container } = render(<OfflineBanner online />)
    expect(container).toBeEmptyDOMElement()
  })
  it('pill reflects connectivity', () => {
    const { rerender } = render(<OfflinePill online />)
    expect(screen.getByRole('status')).toHaveTextContent(/ready to sync|synced/i)
    rerender(<OfflinePill online={false} />)
    expect(screen.getByRole('status')).toHaveTextContent(/offline/i)
  })
})

describe('SyncStateBadge / InlineError / EmptyState', () => {
  it('maps sync statuses to badge copy', () => {
    render(<SyncStateBadge status="failed" />)
    expect(screen.getByText('Sync failed')).toBeInTheDocument()
  })
  it('inline error is an alert', () => {
    render(<InlineError message="No connection" />)
    expect(screen.getByRole('alert')).toHaveTextContent('No connection')
  })
  it('empty state supports an action', () => {
    render(<EmptyState title="Nothing here" description="Create one." action={<button type="button">Create</button>} />)
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument()
  })
})
