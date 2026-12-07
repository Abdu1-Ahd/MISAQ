import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AppHeader } from '../../src/components/layout/AppHeader'
import { BottomNav } from '../../src/components/layout/BottomNav'
import { BottomSheet } from '../../src/components/layout/BottomSheet'
import { PageContainer } from '../../src/components/layout/PageContainer'

describe('BottomNav', () => {
  it('renders navigation with 48px targets inside a router', () => {
    render(<MemoryRouter><BottomNav /></MemoryRouter>)
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /dashboard/i })).toHaveClass('touch-target')
    expect(screen.getByRole('link', { name: /archive/i })).toHaveAttribute('href', '/archive')
  })
})

describe('AppHeader', () => {
  it('shows the brand and language toggle', () => {
    render(<AppHeader />)
    expect(screen.getByText('MISAQ e Amanat')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Change language' })).toBeInTheDocument()
  })
})

describe('BottomSheet', () => {
  it('renders as a modal dialog when open and closes on Escape', async () => {
    const onClose = vi.fn()
    render(<BottomSheet open onClose={onClose} title="Reorder turns"><p>Content</p></BottomSheet>)
    expect(screen.getByRole('dialog', { name: 'Reorder turns' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledOnce()
  })
  it('renders nothing when closed', () => {
    const { container } = render(<BottomSheet open={false} onClose={() => {}} title="x"><p>y</p></BottomSheet>)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('PageContainer', () => {
  it('constrains to the mobile shell width', () => {
    render(<PageContainer data-testid="page">content</PageContainer>)
    expect(screen.getByTestId('page')).toHaveClass('max-w-[480px]')
  })
})
