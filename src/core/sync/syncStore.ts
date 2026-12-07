import { create } from 'zustand'

/** UI-facing summary of the durable queue — feeds SyncStateBadge and OfflineBanner counts. */
interface SyncState {
  pendingCount: number
  failedCount: number
}

export const useSyncStore = create<SyncState>(() => ({ pendingCount: 0, failedCount: 0 }))
