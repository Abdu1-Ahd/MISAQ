import type { Kameti, Period } from '../../types/kameti'
import type { KametiId, PeriodId, UserId } from '../../types/common'
import type { PaymentStatus } from '../../types/payment'
import type { UserProfile } from '../../types/user'
import type { SyncOperationType } from '../sync/sync.types'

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
  listForUser(userId: UserId): Promise<Kameti[]>
  save(kameti: Kameti): Promise<void>
  /** Local write + durable sync intent in one transaction — the only way features persist Kameti data. */
  saveWithSync(kameti: Kameti, operation: SyncOperationType): Promise<void>
  observeDashboard(userId: UserId): Observe<Kameti[]>
  observeKameti(id: KametiId): Observe<Kameti | undefined>
  getCurrentPeriod(kametiId: KametiId): Promise<Period | undefined>
}

export interface PeriodRepository {
  getCurrentPeriod(kametiId: KametiId): Promise<Period | undefined>
  getPeriods(kametiId: KametiId): Promise<Period[]>
  savePeriod(period: Period): Promise<void>
  /** Manager payment toggle: local write-through + one coalesced sync intent. */
  setPayment(kametiId: KametiId, periodId: PeriodId, uid: UserId, status: PaymentStatus, baseVersion: number): Promise<void>
  observeCurrentPeriod(kametiId: KametiId): Observe<Period | undefined>
  /** Creates any started-but-missing period records (all Pending) and marks a finished Kameti completed. */
  ensurePeriods(kameti: Kameti, now: Date): Promise<void>
}

export interface UserRepository {
  getById(id: UserId): Promise<UserProfile | undefined>
  save(profile: UserProfile): Promise<void>
}
