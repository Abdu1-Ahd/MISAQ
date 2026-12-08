import { create } from 'zustand'

/** UI-facing summary of the durable queue — feeds the sync banner and status line. */
interface SyncState {
  pendingCount: number
  failedCount: number
}

export const useSyncStore = create<SyncState>(() => ({ pendingCount: 0, failedCount: 0 }))
