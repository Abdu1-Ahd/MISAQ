import { Timestamp, type DocumentData } from 'firebase/firestore'
import type { Kameti, Period } from '../../types/kameti'
import type { UserProfile } from '../../types/user'
import type { PaymentMap } from '../../types/payment'
import { firestoreKametiSchema, firestorePeriodSchema, firestoreUserSchema } from '../validation/boundarySchemas'

const toIso = (value: unknown): unknown => (value instanceof Timestamp ? value.toDate().toISOString() : value)

export const kametiConverter = {
  fromFirestore: (snapshot: { data: () => DocumentData }): Kameti => {
    const data = snapshot.data()
    return firestoreKametiSchema.parse({
      ...data,
      createdAt: toIso(data.createdAt),
      updatedAt: toIso(data.updatedAt),
      startedAt: toIso(data.startedAt),
      firstTurnDate: toIso(data.firstTurnDate),
    }) as Kameti
  },
}

const convertPayments = (payments: unknown): PaymentMap => {
  if (typeof payments !== 'object' || payments === null) return {}
  return Object.fromEntries(
    Object.entries(payments as Record<string, Record<string, unknown>>).map(([uid, record]) => [
      uid,
      { ...record, status: record.status, updatedAt: toIso(record.updatedAt) },
    ]),
  ) as PaymentMap
}

export const periodConverter = {
  fromFirestore: (snapshot: { data: () => DocumentData }): Period => {
    const data = snapshot.data()
    return firestorePeriodSchema.parse({
      ...data,
      startDate: toIso(data.startDate),
      endDate: toIso(data.endDate),
      createdAt: toIso(data.createdAt),
      payments: convertPayments(data.payments),
    }) as Period
  },
}

export const userConverter = {
  fromFirestore: (snapshot: { data: () => DocumentData }): UserProfile => {
    const data = snapshot.data()
    return firestoreUserSchema.parse({ ...data, createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt) }) as UserProfile
  },
}
