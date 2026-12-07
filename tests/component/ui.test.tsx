import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Avatar } from '../../src/components/ui/Avatar'
import { Badge } from '../../src/components/ui/Badge'
import { Button } from '../../src/components/ui/Button'
import { Card } from '../../src/components/ui/Card'
import { CurrencyInput, Input } from '../../src/components/ui/Input'
import { Spinner } from '../../src/components/ui/Spinner'

describe('Button', () => {
  it('renders, fires onClick, and meets the 48px touch target', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Save</Button>)
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toHaveClass('touch-target')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })
  it('disables interaction while loading and exposes busy state', async () => {
    const onClick = vi.fn()
    render(<Button loading onClick={onClick}>Save</Button>)
    const button = screen.getByRole('button', { name: /save/i })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('Input / CurrencyInput', () => {
  it('associates label with input and surfaces errors accessibly', () => {
    render(<Input label="Kameti name" error="Name is required" />)
    const input = screen.getByLabelText('Kameti name')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent('Name is required')
  })
  it('shows the fixed rupee prefix and hint', () => {
    render(<CurrencyInput label="Amount" hint="Whole rupees only" />)
    expect(screen.getByText('Rs.')).toBeInTheDocument()
    expect(screen.getByLabelText('Amount')).toHaveAttribute('inputmode', 'numeric')
    expect(screen.getByText('Whole rupees only')).toBeInTheDocument()
  })
})

describe('Card / Badge / Avatar / Spinner', () => {
  it('renders card variants', () => {
    const { rerender } = render(<Card data-testid="card">x</Card>)
    expect(screen.getByTestId('card')).toHaveClass('bg-card')
    rerender(<Card variant="tinted" data-testid="card">x</Card>)
    expect(screen.getByTestId('card')).toHaveClass('bg-mint-subtle')
  })
  it('renders badge tones with icons', () => {
    render(<Badge tone="paid" icon={<span>✓</span>}>Paid</Badge>)
    expect(screen.getByText('Paid')).toBeInTheDocument()
  })
  it('derives initials from a name', () => {
    render(<Avatar name="Abdul Ahad" />)
    expect(screen.getByText('AA')).toBeInTheDocument()
  })
  it('exposes a loading status', () => {
    render(<Spinner />)
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
  })
})
