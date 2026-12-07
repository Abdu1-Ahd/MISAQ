import { z } from 'zod'
import { kametiSchema, paymentRecordSchema, periodSchema, userProfileSchema } from './domainSchemas'

/** Schemas validating data at external boundaries (Firestore reads, persisted local records, form payloads). */
export const persistedPaymentSchema = paymentRecordSchema
export const firestoreKametiSchema = kametiSchema
export const firestorePeriodSchema = periodSchema
export const firestoreUserSchema = userProfileSchema
export const joinPayloadSchema = z.object({ kametiId: z.string().min(1), userId: z.string().min(1) })
