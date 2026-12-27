import { z } from './zod'
import { kametiSchema, paymentRecordSchema, periodSchema, userProfileSchema } from './domainSchemas'

/** Schemas validating data at external boundaries (Firestore reads, persisted local records, form payloads). */
export const persistedPaymentSchema = paymentRecordSchema
export const firestoreKametiSchema = kametiSchema
// Strict: whatever is in a queued patch is written, so `status` must never slip through.
export const kametiPatchSchema = kametiSchema
  .pick({ name: true, amount: true, frequencyValue: true, frequencyUnit: true, memberCap: true, deleted: true, firstTurnDate: true })
  .partial()
  .extend({ managerName: z.string().optional(), managerPicture: z.string().optional() })
  .strict()
export const firestorePeriodSchema = periodSchema
export const firestoreUserSchema = userProfileSchema
export const joinPayloadSchema = z.object({ kametiId: z.string().min(1), userId: z.string().min(1) })
