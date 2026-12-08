import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { SyncFailedBanner } from '../../src/app/SyncFailedBanner'
import { database } from '../../src/core/db/database'
import { useSyncStore } from '../../src/core/sync/syncStore'

beforeEach(async () => {
  await database.delete()
  await database.open()
  await database.syncOperations.put({ id: 'op-1', status: 'failed', type: 'markPayment', aggregateId: 'k1', payload: {} } as never)
  useSyncStore.setState({ pendingCount: 0, failedCount: 1 })
})

describe('SyncFailedBanner', () => {
  it('asks before discarding the changes that did not sync', async () => {
    const user = userEvent.setup()
    render(<SyncFailedBanner online />)
    expect(screen.getByRole('alert')).toHaveTextContent('1 change not synced')
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(await database.syncOperations.count()).toBe(1)
    // jsdom has no showModal, so the open dialog counts as hidden.
    const confirm = screen.getAllByRole('button', { name: 'Discard', hidden: true }).at(-1)!
    await user.click(confirm)
    await expect.poll(() => database.syncOperations.count()).toBe(0)
  })
})
