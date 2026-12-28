import { collection, doc, getDoc, onSnapshot, query, where, type DocumentData, type DocumentSnapshot, type QueryDocumentSnapshot, type Unsubscribe } from 'firebase/firestore'
import { database } from '../db/database'
import { useSyncStore } from '../sync/syncStore'
import { kametiConverter, periodConverter, userConverter } from './converters'
import { firestore } from './firestore'
import { addContact } from './contacts'
import { ANSWERED_KEY } from '../repository/deviceOwner'
import type { Kameti, Period } from '../../types/kameti'
import type { UserProfile } from '../../types/user'

/**
 * Firestore → Dexie pull. Screens only ever read Dexie (offline-first); this keeps it fresh.
 * Conflict rule: while a Kameti has unsent or failed local operations, local wins — the remote
 * copy is applied once the queue is clear.
 */

// A write of ours echoes back before the server has set its time: 'estimate' fills that in, where null would make the record unreadable.
const withId = (snapshot: DocumentSnapshot) => ({
  data: () => ({ ...snapshot.data({ serverTimestamps: 'estimate' }), id: snapshot.id }),
})

async function hasPendingOps(aggregateId: string): Promise<boolean> {
  const operations = await database.syncOperations.where('aggregateId').equals(aggregateId).toArray()
  // A failed change still counts: overwriting it here would drop it without the user knowing.
  return operations.some((operation) => operation.status !== 'synced')
}

/** Processing Kametis have no memberOrder on the server yet — the UI uses it as the roster. */
function normalize(kameti: Kameti): Kameti {
  return kameti.status === 'processing' ? { ...kameti, memberOrder: kameti.memberIds } : kameti
}

function parse<T>(convert: (snapshot: { data: () => DocumentData }) => T, snapshot: QueryDocumentSnapshot): T | undefined {
  try {
    return convert(withId(snapshot))
  } catch (error) {
    console.warn(`Skipping invalid document ${snapshot.ref.path}`, error)
    return undefined
  }
}

async function removeKameti(id: string): Promise<void> {
  await database.transaction('rw', database.kametis, database.periods, database.contacts, async () => {
    await database.periods.where('kametiId').equals(id).delete()
    await database.contacts.where('kametiId').equals(id).delete()
    await database.kametis.delete(id)
  })
}

/** Fetches the signed-in user's profile once (before the onboarding decision). */
export async function pullProfile(uid: string): Promise<void> {
  if (!firestore) return
  if (await hasPendingOps(uid)) return
  const snapshot = await getDoc(doc(firestore, 'users', uid))
  if (!snapshot.exists()) return
  const profile: UserProfile = userConverter.fromFirestore(withId(snapshot))
  await database.users.put(profile)
}

/** Fetches one Kameti by id for the invite screen — allowed by Rules while it is still collecting members. */
export async function fetchKameti(id: string): Promise<Kameti | undefined> {
  if (!firestore) return undefined
  const snapshot = await getDoc(doc(firestore, 'kametis', id))
  if (!snapshot.exists() || snapshot.data().deleted) return undefined
  return normalize(kametiConverter.fromFirestore(withId(snapshot)))
}

export function startRemoteSync(uid: string): () => void {
  if (!firestore) return () => undefined
  const db = firestore
  const unsubscribers: Unsubscribe[] = []
  const periodListeners = new Map<string, Unsubscribe>()
  // Latest server copies; null marks a document that exists but cannot be read.
  const managed = new Map<string, Kameti | null>()
  const joined = new Map<string, Kameti | null>()
  const periodCopies = new Map<string, Period[]>()
  let known = new Set<string>()
  // Queries that have had a server answer. Until both have, "not listed" does not mean gone.
  const answered = new Set<Map<string, Kameti | null>>()
  // What the phone held before this session counts as known, so what vanished while the app was closed goes too.
  const seeded = database.kametis.toCollection().primaryKeys().then((ids) => {
    for (const id of ids) known.add(id)
  })

  // One update at a time, so an older copy cannot finish after a newer one.
  let queue: Promise<unknown> = Promise.resolve()
  const inTurn = (task: () => Promise<unknown>) => {
    queue = queue.then(task).catch((error: unknown) => console.warn('Server copy not saved', error))
  }

  // The screens may say "not there" once the server has answered, or has had long enough.
  const answeredOrGivenUp = () => useSyncStore.setState({ awaitingServer: false })
  useSyncStore.setState({ awaitingServer: globalThis.localStorage?.getItem(ANSWERED_KEY) !== uid })
  let patience = setTimeout(answeredOrGivenUp, 10_000)

  const applyPeriods = (kametiId: string) =>
    // The check and the save are one step: a tap made in between must not be written over.
    database.transaction('rw', database.periods, database.syncOperations, async () => {
      const periods = periodCopies.get(kametiId)
      if (periods?.length && !(await hasPendingOps(kametiId))) await database.periods.bulkPut(periods)
    })

  const watchPeriods = (kameti: Kameti) => {
    if (periodListeners.has(kameti.id)) return
    // Rules authorize period reads per document, so the query must prove the same condition.
    const filter = kameti.managerId === uid ? where('managerId', '==', uid) : where('memberIds', 'array-contains', uid)
    periodListeners.set(
      kameti.id,
      onSnapshot(
        query(collection(db, 'kametis', kameti.id, 'periods'), filter),
        async (snapshot) => {
          // An empty cache-only snapshot (offline start) must never be mistaken for "nothing exists".
          if (snapshot.metadata.fromCache) return
          periodCopies.set(kameti.id, snapshot.docs.map((entry) => parse<Period>(periodConverter.fromFirestore, entry)).filter((period) => period !== undefined))
          inTurn(() => applyPeriods(kameti.id))
        },
        (error) => {
          console.warn(`Period listener for ${kameti.id} stopped`, error)
          periodListeners.delete(kameti.id) // a dead listener would never be replaced
        },
      ),
    )
  }

  // A number shared after joining or creating: added once where missing, never put over another phone's change.
  const addMyNumber = async (kametiId: string) => {
    if (await database.contacts.get([kametiId, uid])) return
    const profile = await database.users.get(uid as UserProfile['id'])
    if (!profile?.phoneShared) return
    const phone = await addContact(kametiId, uid, profile.phone)
    await database.contacts.put({ kametiId, uid, phone })
  }

  const apply = async () => {
    await seeded
    const merged = new Map([...joined, ...managed])
    const liveIds = new Set<string>()
    for (const [id, kameti] of merged) {
      if (kameti?.deleted) continue
      liveIds.add(id)
      if (!kameti) continue // unreadable: keep what we have rather than treating it as gone
      await database.transaction('rw', database.kametis, database.syncOperations, async () => {
        if (!(await hasPendingOps(id))) await database.kametis.put(normalize(kameti))
      })
      watchPeriods(kameti)
      void addMyNumber(id).catch((error: unknown) => console.warn(`Number not added to ${id}`, error))
    }
    if (answered.size < 2) {
      for (const id of liveIds) known.add(id)
      return
    }
    // Anything we knew about that vanished from both queries (deleted, or we were removed) goes locally too.
    for (const id of known) {
      if (liveIds.has(id)) continue
      periodListeners.get(id)?.()
      periodListeners.delete(id)
      periodCopies.delete(id)
      if (await hasPendingOps(id)) liveIds.add(id) // check again once the queue clears
      else await removeKameti(id)
    }
    known = liveIds
    // A moment for the screens to read what was just saved.
    clearTimeout(patience)
    patience = setTimeout(answeredOrGivenUp, 300)
    globalThis.localStorage?.setItem(ANSWERED_KEY, uid)
  }

  const watch = (target: Map<string, Kameti | null>, filter: ReturnType<typeof where>) =>
    onSnapshot(
      query(collection(db, 'kametis'), filter),
      // Without this, a query whose documents the other one already cached never reports a server answer.
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache) return
        target.clear()
        for (const entry of snapshot.docs) target.set(entry.id, parse<Kameti>(kametiConverter.fromFirestore, entry) ?? null)
        answered.add(target)
        inTurn(apply)
      },
      (error) => {
        console.warn('Kameti listener stopped; serving local data', error)
        answeredOrGivenUp()
      },
    )

  unsubscribers.push(watch(managed, where('managerId', '==', uid)), watch(joined, where('memberIds', 'array-contains', uid)))

  // Server copies held back while changes were unsent (or failed) are applied once the queue is clear.
  const isBusy = ({ pendingCount, failedCount } = useSyncStore.getState()) => pendingCount + failedCount > 0
  let busy = isBusy()
  unsubscribers.push(
    useSyncStore.subscribe((state) => {
      const wasBusy = busy
      busy = isBusy(state)
      if (wasBusy && !busy) {
        inTurn(apply)
        inTurn(() => Promise.all([...periodCopies.keys()].map(applyPeriods)))
      }
    }),
  )
  return () => {
    for (const unsubscribe of [...unsubscribers, ...periodListeners.values()]) unsubscribe()
    periodListeners.clear()
    clearTimeout(patience)
    answeredOrGivenUp()
  }
}
