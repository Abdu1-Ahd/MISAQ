import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RupeeAmount } from '../../src/components/kameti/RupeeAmount'

describe('RupeeAmount', () => {
  it('formats PKR with tabular numerals', () => {
    render(<RupeeAmount amount={125000} />)
    expect(screen.getByText(/1,25,000|125,000/)).toHaveClass('tnum')
  })
})
