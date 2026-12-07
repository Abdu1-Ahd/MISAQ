import { Timestamp, doc, getDoc, increment, runTransaction, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { joinPayloadSchema } from '../validation/boundarySchemas'
import { AppError } from '../errors/AppError'
import { toAppError } from '../errors/errorMapping'
import { database } from '../db/database'
import { periodConverter } from './converters'
import { firestore } from './firestore'
import type { Kameti, Period } from '../../types/kameti'
import type { UserProfile } from '../../types/user'
import type { SyncOperation } from '../sync/sync.types'
import type { KametiId, PeriodId, UserId } from '../../types/common'
import type { PaymentStatus } from '../../types/payment'

const requireFirestore = () => {
  if (!firestore) throw new AppError('configuration', 'Firebase is not configured.')
  return firestore
}

function throwAsAppError(error: unknown): never {
  throw toAppError(error)
}

/** TRAD §7 — createKameti: single doc set, status 'processing', client-generated ID. */
export async function createKameti(kameti: Kameti): Promise<void> {
  const activeFirestore = requireFirestore()
  try {
    await setDoc(doc(activeFirestore, 'kametis', kameti.id), {
      name: kameti.name,
      managerId: kameti.managerId,
      amount: kameti.amount,
      frequencyValue: kameti.frequencyValue,
      frequencyUnit: kameti.frequencyUnit,
      memberCap: kameti.memberCap,
      memberIds: kameti.memberIds, // Rules: empty, or just the manager
      memberOrder: [],
      ...(kameti.memberNames ? { memberNames: kameti.memberNames } : {}),
      status: 'processing',
      version: 1,
      schemaVersion: kameti.schemaVersion,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  } catch (error) {
    throwAsAppError(error)
  }
}

/** TRAD §7 — startKameti/forceStartKameti share this write path; only the UI differs. */
export async function startKameti(kametiId: KametiId, memberOrder: UserId[], firstTurnDate: string, memberCap: number): Promise<void> {
  const activeFirestore = requireFirestore()
  try {
    await updateDoc(doc(activeFirestore, 'kametis', kametiId), {
      memberOrder,
      memberCap,
      status: 'active',
      startedAt: serverTimestamp(),
      firstTurnDate: Timestamp.fromDate(new Date(firstTurnDate)),
      updatedAt: serverTimestamp(),
      version: increment(1),
    })
  } catch (error) {
    throwAsAppError(error)
  }
}

/** Manager edits (name, amount, cap, roster, completion, soft delete). `version` always increments server-side. */
export async function updateKameti(kameti: Kameti): Promise<void> {
  const activeFirestore = requireFirestore()
  try {
    await updateDoc(doc(activeFirestore, 'kametis', kameti.id), {
      name: kameti.name,
      amount: kameti.amount,
      frequencyValue: kameti.frequencyValue,
      frequencyUnit: kameti.frequencyUnit,
      memberCap: kameti.memberCap,
      memberIds: kameti.memberIds,
      // Before start the roster lives in memberIds; memberOrder stays empty on the server.
      ...(kameti.status === 'processing' ? {} : { memberOrder: kameti.memberOrder }),
      memberNames: kameti.memberNames ?? {},
      status: kameti.status,
      deleted: kameti.deleted ?? false,
      updatedAt: serverTimestamp(),
      version: increment(1),
    })
  } catch (error) {
    throwAsAppError(error)
  }
}

/** Own profile: create on first save, field-limited update afterwards (Rules: users/{uid}). */
export async function saveProfileRemote(profile: UserProfile): Promise<void> {
  const activeFirestore = requireFirestore()
  try {
    const reference = doc(activeFirestore, 'users', profile.id)
    if ((await getDoc(reference)).exists()) {
      await updateDoc(reference, { displayName: profile.displayName, phone: profile.phone, onboardingComplete: profile.onboardingComplete, updatedAt: serverTimestamp() })
    } else {
      await setDoc(reference, {
        displayName: profile.displayName,
        email: profile.email,
        phone: profile.phone,
        onboardingComplete: profile.onboardingComplete,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    }
  } catch (error) {
    throwAsAppError(error)
  }
}

/** Manager-only field-level payment update — never rewrites the whole period. */
export async function markPayment(kametiId: KametiId, periodId: PeriodId, uid: UserId, status: PaymentStatus, by: UserId = uid): Promise<void> {
  const activeFirestore = requireFirestore()
  try {
    await updateDoc(doc(activeFirestore, 'kametis', kametiId, 'periods', periodId), {
      [`payments.${uid}`]: { status, updatedAt: serverTimestamp(), updatedBy: by },
    })
  } catch (error) {
    throwAsAppError(error)
  }
}

/** Period documents carry the roster snapshot so Rules authorize without cross-doc reads (plan D10). */
export async function savePeriodRemote(period: Period): Promise<void> {
  const activeFirestore = requireFirestore()
  try {
    const reference = doc(activeFirestore, 'kametis', period.kametiId, 'periods', period.id)
    // Create-only: a retried operation must never reset payments already recorded on the server.
    const existing = await runTransaction(activeFirestore, async (transaction) => {
      const snapshot = await transaction.get(reference)
      if (snapshot.exists()) return snapshot.data()
      transaction.set(reference, {
        kametiId: period.kametiId,
        periodIndex: period.periodIndex,
        turnHolderUid: period.turnHolderUid,
        managerId: period.managerId,
        memberIds: period.memberIds,
        startDate: Timestamp.fromDate(new Date(period.startDate)),
        endDate: Timestamp.fromDate(new Date(period.endDate)),
        payments: Object.fromEntries(Object.keys(period.payments).map((member) => [member, { status: 'pending' }])),
        createdAt: serverTimestamp(),
      })
      return undefined
    })
    // Already on the server (e.g. created from another device): adopt it so local payments match.
    if (existing) await database.periods.put(periodConverter.fromFirestore({ data: () => ({ ...existing, id: period.id }) }))
  } catch (error) {
    throwAsAppError(error)
  }
}

/**
 * TRAD §7 — joinKameti must be a transaction: it re-reads committed state so two
 * simultaneous joins on the last slot serialize (one succeeds, one sees "full").
 * Joining is inherently online; it is never queued (plan R5).
 */
export async function joinKameti(kametiId: KametiId, userId: UserId, displayName: string): Promise<void> {
  const activeFirestore = requireFirestore()
  joinPayloadSchema.parse({ kametiId, userId })
  try {
    await runTransaction(activeFirestore, async (transaction) => {
      const reference = doc(activeFirestore, 'kametis', kametiId)
      const snapshot = await transaction.get(reference)
      if (!snapshot.exists()) throw new AppError('validation', 'This Kameti could not be found.')
      const data = snapshot.data()
      if (data.status !== 'processing' || !Array.isArray(data.memberIds) || typeof data.memberCap !== 'number') {
        throw new AppError('validation', 'This Kameti is not accepting members.')
      }
      const members = data.memberIds as string[]
      if (members.includes(userId)) return
      if (members.length >= data.memberCap) throw new AppError('validation', 'This Kameti is full.')
      transaction.update(reference, { memberIds: [...members, userId], [`memberNames.${userId}`]: displayName, updatedAt: serverTimestamp() })
    })
  } catch (error) {
    throwAsAppError(error)
  }
}

/** Sync processor (WP-6.4): replays a durable queued operation against Firestore. */
export async function processFirebaseOperation(operation: SyncOperation): Promise<void> {
  const payload = operation.payload as Record<string, unknown>
  switch (operation.type) {
    case 'createKameti':
      await createKameti(payload.kameti as Kameti)
      return
    case 'startKameti':
      await startKameti(payload.kametiId as KametiId, payload.memberOrder as UserId[], payload.firstTurnDate as string, payload.memberCap as number)
      return
    case 'updateKameti':
      await updateKameti(payload.kameti as Kameti)
      return
    case 'savePeriod':
      await savePeriodRemote(payload.period as Period)
      return
    case 'markPayment':
      await markPayment(payload.kametiId as KametiId, payload.periodId as PeriodId, payload.uid as UserId, payload.status as PaymentStatus, (payload.by ?? payload.uid) as UserId)
      return
    case 'saveProfile':
      await saveProfileRemote(payload.profile as UserProfile)
      return
    default: {
      const exhaustive: never = operation.type
      throw new AppError('validation', `Unknown sync operation: ${String(exhaustive)}`)
    }
  }
}
