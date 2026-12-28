import { beforeEach, expect, it, vi } from 'vitest'
import { currentInvite } from '../../src/core/firebase/invites'

const store = vi.hoisted(() => ({ setDoc: vi.fn(), getDocsFromServer: vi.fn() }))
vi.mock('../../src/core/firebase/firestore', () => ({ firestore: {} }))
vi.mock('../../src/core/firebase/remoteSync', () => ({ fetchKameti: vi.fn() }))
vi.mock('firebase/firestore', () => ({
  ...store,
  collection: vi.fn(),
  doc: (_db: unknown, _path: string, id: string) => ({ id }),
  getDoc: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  writeBatch: vi.fn(),
  serverTimestamp: vi.fn(),
  Timestamp: { fromMillis: vi.fn() },
}))

const refused = Object.assign(new Error('taken'), { code: 'permission-denied' })

beforeEach(() => {
  store.getDocsFromServer.mockResolvedValue({ docs: [] })
  store.setDoc.mockReset()
})

it('tries another code when one is taken', async () => {
  store.setDoc.mockRejectedValueOnce(refused).mockResolvedValue(undefined)
  const token = await currentInvite('k1', 'manager')
  expect(store.setDoc).toHaveBeenCalledTimes(2)
  expect(token).toBe((store.setDoc.mock.calls[1]![0] as { id: string }).id)
})

it('gives up after three refusals, so a real permission problem is not hidden', async () => {
  store.setDoc.mockRejectedValue(refused)
  await expect(currentInvite('k1', 'manager')).rejects.toThrow()
  expect(store.setDoc).toHaveBeenCalledTimes(3)
})
