import type { IsoDate, KametiId, PeriodId, UserId } from './common'
import type { PaymentChange, PaymentMap } from './payment'

export type KametiStatus = 'processing' | 'active' | 'completed'
export type FrequencyUnit = 'days' | 'weeks' | 'months'

export interface Kameti {
  id: KametiId
  name: string
  managerId: UserId
  amount: number
  frequencyValue: number
  frequencyUnit: FrequencyUnit
  memberCap: number
  memberIds: UserId[]
  memberOrder: UserId[]
  /** Display names by uid, stored on the Kameti so members can see each other without reading other profiles. */
  memberNames?: Record<string, string>
  /** Picture names by uid, stored beside the names. */
  memberPictures?: Record<string, string>
  /** The finished Kameti this one was renewed from (PRD F-37). */
  renewedFrom?: string
  /** Soft delete: Rules forbid deleting documents, so the manager hides the Kameti instead. */
  deleted?: boolean
  status: KametiStatus
  startedAt?: IsoDate
  firstTurnDate?: IsoDate
  updatedAt: IsoDate
  version: number
  schemaVersion: number
  createdAt: IsoDate
}

export interface Period {
  id: PeriodId
  kametiId: KametiId
  periodIndex: number
  turnHolderUid: UserId
  /** Denormalized roster snapshot — lets Firestore Rules authorize without cross-document reads (plan D10). */
  managerId: UserId
  memberIds: UserId[]
  startDate: IsoDate
  endDate: IsoDate
  payments: PaymentMap
  /** Who was marked what and when. Missing on records made before payments were logged. */
  history?: PaymentChange[]
  /** What each member paid that turn, so a later change of amount does not re-price it. */
  amount?: number
  createdAt: IsoDate
}
