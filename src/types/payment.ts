import type { IsoDate, UserId } from './common'

export type PaymentStatus = 'paid' | 'pending'

export interface PaymentRecord {
  status: PaymentStatus
  updatedAt?: IsoDate
  updatedBy?: UserId
}

/** One entry of a turn's append-only change log. */
export interface PaymentChange {
  uid: UserId
  status: PaymentStatus
  at: IsoDate
  by: UserId
}

export type PaymentMap = Record<string, PaymentRecord>
