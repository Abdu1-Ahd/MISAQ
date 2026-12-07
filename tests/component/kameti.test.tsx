import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CountdownPill } from '../../src/components/kameti/CountdownPill'
import { MemberRow } from '../../src/components/kameti/MemberRow'
import { PaymentToggle } from '../../src/components/kameti/PaymentToggle'
import { RupeeAmount } from '../../src/components/kameti/RupeeAmount'
import { TurnCard } from '../../src/components/kameti/TurnCard'

describe('RupeeAmount', () => {
  it('formats PKR with tabular numerals', () => {
    render(<RupeeAmount amount={125000} />)
    expect(screen.getByText(/1,25,000|125,000/)).toHaveClass('tnum')
  })
})

describe('CountdownPill', () => {
  it('renders upcoming, today, and passed states', () => {
    const { rerender } = render(<CountdownPill countdown={{ totalDays: 14, label: 'before' }} />)
    expect(screen.getByText('In 14 days')).toBeInTheDocument()
    rerender(<CountdownPill countdown={{ totalDays: 0, label: 'today' }} />)
    expect(screen.getByText('Today')).toBeInTheDocument()
    rerender(<CountdownPill countdown={{ totalDays: -3, label: 'passed' }} />)
    expect(screen.getByText('Passed')).toBeInTheDocument()
  })
})

describe('PaymentToggle', () => {
  it('reflects the current status and emits the next one', async () => {
    const onChange = vi.fn()
    const { rerender } = render(<PaymentToggle status="pending" onChange={onChange} />)
    expect(screen.getByRole('button', { name: /pending/i })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: /paid/i }))
    expect(onChange).toHaveBeenCalledWith('paid')
    rerender(<PaymentToggle status="paid" onChange={onChange} />)
    expect(screen.getByRole('button', { name: /paid/i })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('MemberRow', () => {
  it('shows turn number, name, and trailing badge', () => {
    render(<MemberRow name="Fatima Khan" turnIndex={2} trailing={<span>badge</span>} />)
    expect(screen.getByText('Turn #3')).toBeInTheDocument()
    expect(screen.getByText('Fatima Khan')).toBeInTheDocument()
    expect(screen.getByText('badge')).toBeInTheDocument()
    expect(screen.getByText('FK')).toBeInTheDocument()
  })
})

describe('TurnCard', () => {
  const base = { holderName: 'Ahmed Raza', amount: 5000, periodLabel: '1 Sep – 1 Oct', countdown: { totalDays: 5, label: 'before' as const } }
  it('features the current turn with tinted card and countdown', () => {
    render(<TurnCard {...base} state="current" />)
    expect(screen.getByText('Current turn')).toBeInTheDocument()
    expect(screen.getByText('In 5 days')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Raza')).toBeInTheDocument()
  })
  it('marks the viewer’s own turn', () => {
    render(<TurnCard {...base} state="upcoming" isOwnTurn />)
    expect(screen.getByText('Your turn')).toBeInTheDocument()
  })
  it('renders passed turns with gentle styling and no countdown', () => {
    render(<TurnCard {...base} state="passed" countdown={{ totalDays: -2, label: 'passed' }} />)
    expect(screen.getByText('Turn passed')).toBeInTheDocument()
    expect(screen.queryByText(/days/i)).not.toBeInTheDocument()
  })
})
