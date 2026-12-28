import { create } from 'zustand'

/** UI-facing summary of the durable queue — feeds the sync banner and status line. */
interface SyncState {
  pendingCount: number
  failedCount: number
  /** Why one failed, where we can say it in plain words. */
  failedReason?: string
  /** Signed in, and the server has not yet said which Kametis there are: "not on this phone" is not "not there". */
  awaitingServer: boolean
}

export const useSyncStore = create<SyncState>(() => ({ pendingCount: 0, failedCount: 0, awaitingServer: false }))
