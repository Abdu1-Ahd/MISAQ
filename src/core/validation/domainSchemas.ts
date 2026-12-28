import { z } from './zod'
import { MAX_MEMBER_CAP, MIN_MEMBER_CAP, PICTURE_NAMES } from '../config/constants'

export const frequencyUnitSchema = z.enum(['days', 'weeks', 'months'])
export const kametiStatusSchema = z.enum(['processing', 'active', 'completed'])
export const paymentStatusSchema = z.enum(['paid', 'pending'])

export const paymentRecordSchema = z.object({
  status: paymentStatusSchema,
  updatedAt: z.iso.datetime().optional(),
  updatedBy: z.string().optional(),
})

const paymentChangeSchema = z.object({ uid: z.string(), status: paymentStatusSchema, at: z.iso.datetime(), by: z.string() })

export const kametiSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  managerId: z.string().min(1),
  amount: z.number().positive(),
  frequencyValue: z.number().int().positive(),
  frequencyUnit: frequencyUnitSchema,
  memberCap: z.number().int().min(MIN_MEMBER_CAP).max(MAX_MEMBER_CAP),
  memberIds: z.array(z.string()),
  memberOrder: z.array(z.string()),
  memberNames: z.record(z.string(), z.string()).optional(),
  // Any text is read: an unknown picture name just shows the person's initial.
  memberPictures: z.record(z.string(), z.string()).optional(),
  renewedFrom: z.string().optional(),
  deleted: z.boolean().optional(),
  status: kametiStatusSchema,
  startedAt: z.iso.datetime().optional(),
  firstTurnDate: z.iso.datetime().optional(),
  updatedAt: z.iso.datetime(),
  version: z.number().int().nonnegative(),
  schemaVersion: z.number().int().positive(),
  createdAt: z.iso.datetime(),
})

export const periodSchema = z.object({
  id: z.string().min(1),
  kametiId: z.string().min(1),
  periodIndex: z.number().int().nonnegative(),
  turnHolderUid: z.string().min(1),
  managerId: z.string().min(1),
  memberIds: z.array(z.string()),
  startDate: z.iso.datetime(),
  endDate: z.iso.datetime(),
  payments: z.record(z.string(), paymentRecordSchema),
  amount: z.number().positive().optional(),
  // The log is extra: a damaged entry is dropped, never the turn with it.
  history: z
    .array(paymentChangeSchema.nullable().catch(null))
    .transform((entries) => entries.filter((entry) => entry !== null))
    .optional()
    .catch(undefined),
  createdAt: z.iso.datetime(),
})

export const userProfileSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().trim().min(1).max(80),
  email: z.string().email(),
  phone: z.string().trim().min(10).max(15),
  photoUrl: z.string().url().optional(),
  // A picture this version doesn't know is ignored, never the profile with it.
  picture: z.enum(PICTURE_NAMES).optional().catch(undefined),
  /** The person has seen that their Kameti can see their number. */
  phoneShared: z.boolean().optional(),
  onboardingComplete: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})
