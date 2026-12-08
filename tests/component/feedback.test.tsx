import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { InlineError } from '../../src/components/feedback/InlineError'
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

describe('InlineError', () => {
  it('is an alert', () => {
    render(<InlineError message="No connection" />)
    expect(screen.getByRole('alert')).toHaveTextContent('No connection')
  })
})
