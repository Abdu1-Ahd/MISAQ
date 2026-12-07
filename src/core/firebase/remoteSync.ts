import { collection, doc, getDoc, onSnapshot, query, where, type DocumentData, type QueryDocumentSnapshot, type Unsubscribe } from 'firebase/firestore'
import { database } from '../db/database'
import { kametiConverter, periodConverter, userConverter } from './converters'
import { firestore } from './firestore'
import type { Kameti, Period } from '../../types/kameti'
import type { UserProfile } from '../../types/user'

/**
 * Firestore → Dexie pull. Screens only ever read Dexie (offline-first); this keeps it fresh.
 * Conflict rule: while a Kameti has queued/syncing local operations, local wins — the remote
 * copy is applied after the queue flushes and the next snapshot arrives.
 */

const withId = (snapshot: QueryDocumentSnapshot | { id: string; data: () => DocumentData | undefined }) => ({
  data: () => ({ ...snapshot.data(), id: snapshot.id }),
})

async function hasPendingOps(aggregateId: string): Promise<boolean> {
  const operations = await database.syncOperations.where('aggregateId').equals(aggregateId).toArray()
  return operations.some((operation) => operation.status === 'queued' || operation.status === 'syncing')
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
  await database.transaction('rw', database.kametis, database.periods, async () => {
    await database.periods.where('kametiId').equals(id).delete()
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
  const managed = new Map<string, Kameti>()
  const joined = new Map<string, Kameti>()
  let known = new Set<string>()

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
          if (snapshot.metadata.fromCache || (await hasPendingOps(kameti.id))) return
          const periods = snapshot.docs.map((entry) => parse<Period>(periodConverter.fromFirestore, entry)).filter((period) => period !== undefined)
          if (periods.length) await database.periods.bulkPut(periods)
        },
        () => undefined,
      ),
    )
  }

  const apply = async () => {
    const merged = new Map([...joined, ...managed])
    const live = [...merged.values()].filter((kameti) => !kameti.deleted)
    for (const kameti of live) {
      if (!(await hasPendingOps(kameti.id))) await database.kametis.put(normalize(kameti))
      watchPeriods(kameti)
    }
    const liveIds = new Set<string>(live.map((kameti) => kameti.id))
    // Anything we knew about that vanished from both queries (deleted, or we were removed) goes locally too.
    for (const id of known) {
      if (liveIds.has(id)) continue
      periodListeners.get(id)?.()
      periodListeners.delete(id)
      if (!(await hasPendingOps(id))) await removeKameti(id)
    }
    known = liveIds
  }

  const watch = (target: Map<string, Kameti>, filter: ReturnType<typeof where>) =>
    onSnapshot(
      query(collection(db, 'kametis'), filter),
      (snapshot) => {
        if (snapshot.metadata.fromCache) return
        target.clear()
        for (const entry of snapshot.docs) {
          const kameti = parse<Kameti>(kametiConverter.fromFirestore, entry)
          if (kameti) target.set(kameti.id, kameti)
        }
        void apply()
      },
      () => undefined, // offline or signed out: keep serving local data
    )

  unsubscribers.push(watch(managed, where('managerId', '==', uid)), watch(joined, where('memberIds', 'array-contains', uid)))
  return () => {
    for (const unsubscribe of [...unsubscribers, ...periodListeners.values()]) unsubscribe()
    periodListeners.clear()
  }
}
