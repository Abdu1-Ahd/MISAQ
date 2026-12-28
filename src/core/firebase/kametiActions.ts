import { Timestamp, arrayRemove, arrayUnion, collection, deleteField, doc, getDoc, getDocsFromServer, increment, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore'
import { revokeInvites } from './invites'
import { myKametis } from './account'
import { saveContact } from './contacts'
import { firestoreKametiSchema, firestorePeriodSchema, joinPayloadSchema, kametiPatchSchema } from '../validation/boundarySchemas'
import { AppError } from '../errors/AppError'
import { toAppError } from '../errors/errorMapping'
import { database } from '../db/database'
import { periodConverter } from './converters'
import { firestore } from './firestore'
import type { Kameti, Period } from '../../types/kameti'
import type { UserProfile } from '../../types/user'
import { ROSTER_CHANGED, settingsOf, type KametiPatch, type MemberChanges, type SyncOperation } from '../sync/sync.types'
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
  const reference = doc(activeFirestore, 'kametis', kameti.id)
  try {
    await setDoc(reference, {
      name: kameti.name,
      managerId: kameti.managerId,
      amount: kameti.amount,
      frequencyValue: kameti.frequencyValue,
      frequencyUnit: kameti.frequencyUnit,
      memberCap: kameti.memberCap,
      memberIds: kameti.memberIds, // Rules: empty, just the manager, or (renewal) people from the old Kameti
      memberOrder: [],
      ...(kameti.memberNames ? { memberNames: kameti.memberNames } : {}),
      ...(kameti.memberPictures ? { memberPictures: kameti.memberPictures } : {}),
      ...(kameti.renewedFrom ? { renewedFrom: kameti.renewedFrom } : {}),
      status: 'processing',
      version: 1,
      schemaVersion: kameti.schemaVersion,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  } catch (error) {
    // A retry after a write that did arrive looks like an update to the Rules. It is already done.
    if ((await getDoc(reference).catch(() => undefined))?.exists()) return
    throwAsAppError(error)
  }
}

/** TRAD §7 — startKameti/forceStartKameti share this write path; only the UI differs. */
export async function startKameti(kametiId: KametiId, memberOrder: UserId[], firstTurnDate: string, memberCap: number): Promise<void> {
  const activeFirestore = requireFirestore()
  const reference = doc(activeFirestore, 'kametis', kametiId)
  try {
    await updateDoc(reference, {
      memberOrder,
      memberCap,
      status: 'active',
      startedAt: serverTimestamp(),
      firstTurnDate: Timestamp.fromDate(new Date(firstTurnDate)),
      updatedAt: serverTimestamp(),
      version: increment(1),
    })
  } catch (error) {
    // A retry after a Start that did arrive is refused (startedAt is fixed). Same order and date: it is already done.
    const data = (await getDoc(reference).catch(() => undefined))?.data()
    if (data && data.status !== 'processing' && data.firstTurnDate?.toMillis() === Date.parse(firstTurnDate) && String(data.memberOrder) === String(memberOrder)) return
    if (data?.status === 'processing' && String([...data.memberIds].sort()) !== String([...memberOrder].sort())) throw new AppError('validation', ROSTER_CHANGED)
    throwAsAppError(error)
  }
}

/**
 * Manager edits (name, amount, cap, roster, soft delete). `version` always increments server-side.
 * Only what changed is written, never the phone's whole copy: it may be out of date, and people may have joined since.
 */
export async function updateKameti(kameti: Pick<Kameti, 'id' | 'managerId' | 'status'>, patch: KametiPatch, members: MemberChanges = {}): Promise<void> {
  const activeFirestore = requireFirestore()
  const reference = doc(activeFirestore, 'kametis', kameti.id)
  const { managerName, managerPicture, firstTurnDate, ...settings } = patch
  const fields = {
    // Members pay the Manager, so that name is kept up to date whether or not the Manager is a member.
    ...(managerName ? { [`memberNames.${kameti.managerId}`]: managerName.slice(0, 80) } : {}),
    ...(managerPicture ? { [`memberPictures.${kameti.managerId}`]: managerPicture } : {}),
    ...settings,
    // Only before Start: a Kameti already running on paper says when it began. The Rules fix it from then on.
    ...(firstTurnDate && kameti.status === 'processing' ? { firstTurnDate: Timestamp.fromDate(new Date(firstTurnDate)) } : {}),
    updatedAt: serverTimestamp(),
    version: increment(1),
  }
  const changes = Object.entries(members)
  const removed = changes.filter(([uid, name]) => name === null && uid !== kameti.managerId).map(([uid]) => uid)
  try {
    if (!changes.length) {
      await updateDoc(reference, fields)
      return
    }
    // The link goes first: a failure part-way must not leave a removed person able to join again.
    if (removed.length) await revokeInvites(kameti.id, kameti.managerId)
    await runTransaction(activeFirestore, async (transaction) => {
      const data = (await transaction.get(reference)).data()
      const current = (data?.memberIds ?? []) as string[]
      const processing = (data?.status ?? kameti.status) === 'processing'
      // Only the Manager is ever added here, and the Manager takes the first turn.
      const added = changes.filter(([uid, name]) => name !== null && !current.includes(uid)).map(([uid]) => uid)
      transaction.update(reference, {
        ...fields,
        memberIds: [...added, ...current.filter((uid) => members[uid] !== null)],
        // Once started, a removal also closes up the turn order (PRD F-18).
        ...(processing ? {} : { memberOrder: ((data?.memberOrder ?? []) as string[]).filter((uid) => members[uid] !== null) }),
        // After Start a removed member's name stays, so past records still say who it was.
        ...Object.fromEntries(changes.filter(([uid, name]) => name !== null || (processing && uid !== kameti.managerId)).map(([uid, name]) => [`memberNames.${uid}`, name?.slice(0, 80) ?? deleteField()])),
        ...Object.fromEntries(processing ? removed.map((uid) => [`memberPictures.${uid}`, deleteField()]) : []),
      })
    })
    if (removed.length) await cutOff(kameti, removed)
  } catch (error) {
    throwAsAppError(error)
  }
}

/** After a removal: end the person's access to past records (which stay). */
async function cutOff(kameti: Pick<Kameti, 'id' | 'managerId'>, removed: string[]): Promise<void> {
  const activeFirestore = requireFirestore()
  const periods = await getDocsFromServer(query(collection(activeFirestore, 'kametis', kameti.id, 'periods'), where('managerId', '==', kameti.managerId)))
  const batch = writeBatch(activeFirestore)
  for (const period of periods.docs) batch.update(period.ref, { memberIds: arrayRemove(...removed) })
  // Their number goes with them.
  for (const uid of removed) batch.delete(doc(activeFirestore, 'kametis', kameti.id, 'contacts', uid))
  await batch.commit()
}

/** Own profile: create on first save, field-limited update afterwards (Rules: users/{uid}). */
export async function saveProfileRemote(profile: UserProfile): Promise<void> {
  const activeFirestore = requireFirestore()
  // Left out when unset: Firestore refuses undefined.
  const chosen = {
    ...(profile.picture ? { picture: profile.picture } : {}),
    ...(profile.phoneShared === undefined ? {} : { phoneShared: profile.phoneShared }),
  }
  try {
    const reference = doc(activeFirestore, 'users', profile.id)
    if ((await getDoc(reference)).exists()) {
      await updateDoc(reference, { displayName: profile.displayName, phone: profile.phone, onboardingComplete: profile.onboardingComplete, ...chosen, updatedAt: serverTimestamp() })
    } else {
      await setDoc(reference, {
        displayName: profile.displayName,
        email: profile.email,
        phone: profile.phone,
        onboardingComplete: profile.onboardingComplete,
        ...chosen,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    }
    await shareSelf(profile)
  } catch (error) {
    throwAsAppError(error)
  }
}

/**
 * Others see the name, picture and number kept with each Kameti. The name and picture in the ones I run are
 * sent by their own queued updates; in the ones I joined the Rules let me change my own and nothing else.
 */
async function shareSelf({ id: uid, displayName, picture, phone, phoneShared }: UserProfile): Promise<void> {
  // Removed from it, or it was deleted, since the list was read: nothing of mine to change there.
  const gone = (error: unknown) => {
    if (toAppError(error).code !== 'permission-denied') throw error
  }
  for (const { id, deleted, kameti } of await myKametis(uid)) {
    if (deleted || !kameti) continue
    if (kameti.managerId !== uid && (kameti.memberNames?.[uid] !== displayName || (picture && kameti.memberPictures?.[uid] !== picture))) {
      await updateDoc(doc(requireFirestore(), 'kametis', id), {
        [`memberNames.${uid}`]: displayName.slice(0, 80),
        ...(picture ? { [`memberPictures.${uid}`]: picture } : {}),
        updatedAt: serverTimestamp(),
      }).catch(gone)
    }
    if (phoneShared) await saveContact(id, uid, phone).catch(gone)
  }
}

/** Manager-only field-level payment update — never rewrites the whole period. */
export async function markPayment(kametiId: KametiId, periodId: PeriodId, who: UserId | UserId[], status: PaymentStatus, by?: UserId, at = new Date().toISOString()): Promise<void> {
  // Several people go in one write: a Kameti added part-way has whole past turns to record.
  const paid = [who].flat().map((uid) => ({ uid, status, at, by: by ?? uid }))
  const activeFirestore = requireFirestore()
  try {
    await updateDoc(doc(activeFirestore, 'kametis', kametiId, 'periods', periodId), {
      ...Object.fromEntries(paid.map((entry) => [`payments.${entry.uid}`, { status, updatedAt: serverTimestamp(), updatedBy: entry.by }])),
      history: arrayUnion(...paid), // append-only (SECURITY §3)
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
        ...(period.amount ? { amount: period.amount } : {}),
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
export async function joinKameti(kametiId: KametiId, userId: UserId, displayName: string, picture?: string): Promise<void> {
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
      transaction.update(reference, { memberIds: [...members, userId], [`memberNames.${userId}`]: displayName.slice(0, 80), ...(picture ? { [`memberPictures.${userId}`]: picture } : {}), updatedAt: serverTimestamp() })
    })
  } catch (error) {
    throwAsAppError(error)
  }
}

/** The queue is read back from the phone's storage, so records are checked before they are sent. */
function checked<T>(schema: { safeParse: (value: unknown) => { success: boolean } }, value: unknown): T {
  if (!schema.safeParse(value).success) throw new AppError('validation', 'This change is damaged and cannot be sent.')
  return value as T
}

/** Sync processor (WP-6.4): replays a durable queued operation against Firestore. */
export async function processFirebaseOperation(operation: SyncOperation): Promise<void> {
  const payload = operation.payload as Record<string, unknown>
  switch (operation.type) {
    case 'createKameti':
      await createKameti(checked<Kameti>(firestoreKametiSchema, payload.kameti))
      return
    case 'startKameti':
      await startKameti(payload.kametiId as KametiId, payload.memberOrder as UserId[], payload.firstTurnDate as string, payload.memberCap as number)
      return
    case 'updateKameti': {
      // The previous app version queued the whole Kameti instead of a patch.
      const old = payload.kameti ? checked<Kameti>(firestoreKametiSchema, payload.kameti) : undefined
      const target = old ?? { id: payload.kametiId as KametiId, managerId: payload.managerId as UserId, status: payload.status as Kameti['status'] }
      const patch = checked<KametiPatch>(kametiPatchSchema, payload.patch ?? (old && settingsOf(old)))
      await updateKameti(target, patch, payload.members as MemberChanges | undefined)
      return
    }
    case 'savePeriod':
      await savePeriodRemote(checked<Period>(firestorePeriodSchema, payload.period))
      return
    case 'markPayment':
      await markPayment(payload.kametiId as KametiId, payload.periodId as PeriodId, (payload.uids ?? payload.uid) as UserId | UserId[], payload.status as PaymentStatus, payload.by as UserId | undefined, payload.at as string | undefined)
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
