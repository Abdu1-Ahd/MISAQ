import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { InlineError } from '../../src/components/feedback/InlineError'
import { ToastProvider, useToast } from '../../src/components/feedback/Toast'
import { Seat } from '../../src/components/circle/Seat'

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

  it('goes away when tapped, so it does not sit over a button', async () => {
    render(<ToastProvider><ToastTrigger /></ToastProvider>)
    await userEvent.click(screen.getByRole('button', { name: 'Trigger' }))
    await userEvent.click(screen.getByRole('button', { name: 'Payment saved' }))
    expect(screen.queryByText('Payment saved')).toBeNull()
  })
})

describe('Seat', () => {
  it('shows the whole first character of a name, emoji too', () => {
    const { container } = render(<Seat state="member" size={40} name="🌸 Noor" />)
    expect(container).toHaveTextContent('🌸')
  })
})

describe('InlineError', () => {
  it('is an alert', () => {
    render(<InlineError message="No connection" />)
    expect(screen.getByRole('alert')).toHaveTextContent('No connection')
  })
})
