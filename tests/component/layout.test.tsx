import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BottomSheet } from '../../src/components/layout/BottomSheet'

describe('BottomSheet', () => {
  it('renders a named dialog when open and closes on Escape (the dialog cancel event)', () => {
    const onClose = vi.fn()
    render(<BottomSheet open onClose={onClose} title="Invite"><p>Content</p></BottomSheet>)
    // jsdom has no showModal, so the dialog counts as hidden here.
    const dialog = screen.getByRole('dialog', { hidden: true })
    expect(dialog).toHaveAttribute('aria-label', 'Invite')
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(onClose).toHaveBeenCalledOnce()
  })
  it('renders nothing when closed', () => {
    const { container } = render(<BottomSheet open={false} onClose={() => {}} title="x"><p>y</p></BottomSheet>)
    expect(container).toBeEmptyDOMElement()
  })
})
