import type { Kameti, Period } from '../../types/kameti'
import type { KametiId, PeriodId, UserId } from '../../types/common'
import type { PaymentStatus } from '../../types/payment'
import type { UserProfile } from '../../types/user'
import type { MemberChanges, SyncOperationType } from '../sync/sync.types'

/** Minimal observable shape satisfied by Dexie's liveQuery (plan WP-6.3). */
export interface Observe<T> {
  subscribe(next: (value: T) => void): { unsubscribe(): void }
}

/** Everything a Kameti screen renders: the Kameti, its periods (oldest first), and member profiles by id. */
export interface KametiDetail {
  kameti: Kameti
  periods: Period[]
  users: Record<string, UserProfile>
}

export interface KametiRepository {
  remove(id: KametiId): Promise<void>
  observeDetail(id: KametiId): Observe<KametiDetail | undefined>
  observeDashboardDetails(userId: UserId): Observe<KametiDetail[]>
  getById(id: KametiId): Promise<Kameti | undefined>
  save(kameti: Kameti): Promise<void>
  /** Local write + durable sync intent in one transaction — the only way features persist Kameti data. */
  saveWithSync(kameti: Kameti, operation: SyncOperationType, members?: MemberChanges): Promise<void>
  observeDashboard(userId: UserId): Observe<Kameti[]>
}

export interface PeriodRepository {
  /** Manager payment toggle: local write-through + one coalesced sync intent. */
  setPayment(kametiId: KametiId, periodId: PeriodId, uid: UserId, status: PaymentStatus, baseVersion: number): Promise<void>
  /** Creates any started-but-missing period records (all Pending). Completion is never stored: a wrong phone date could not be undone. */
  ensurePeriods(kameti: Kameti, now: Date): Promise<void>
  /** Start, the turns already begun and who had paid them, saved together. `paid` is by turn number. */
  start(kameti: Kameti, paid?: Record<number, UserId[]>): Promise<void>
}

export interface UserRepository {
  getById(id: UserId): Promise<UserProfile | undefined>
  save(profile: UserProfile): Promise<void>
}
