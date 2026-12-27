import { Timestamp, collection, doc, getDoc, getDocsFromServer, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore'
import { AppError } from '../errors/AppError'
import { toAppError } from '../errors/errorMapping'
import { firestore } from './firestore'
import { fetchKameti } from './remoteSync'
import { isShortCode, newInviteCode } from '../../utils/inviteCode'
import type { Kameti } from '../../types/kameti'

// PRD F-42: 7 days. An hour short, so a phone clock running ahead does not trip the Rules' limit.
const INVITE_LIFE_MS = 7 * 24 * 3_600_000 - 3_600_000

const requireFirestore = () => {
  if (!firestore) throw new AppError('configuration', 'Firebase is not configured.')
  return firestore
}

const activeInvites = (kametiId: string, managerId: string) =>
  getDocsFromServer(query(collection(requireFirestore(), 'invites'), where('createdBy', '==', managerId), where('kametiId', '==', kametiId), where('status', '==', 'active')))

/** The Manager's current short code; makes one when none is live. Older long links keep working beside it. */
export async function currentInvite(kametiId: string, managerId: string): Promise<string> {
  const live = (await activeInvites(kametiId, managerId)).docs.find((entry) => isShortCode(entry.id) && (entry.data().expiresAt as Timestamp).toMillis() > Date.now())
  if (live) return live.id
  // The Rules refuse to write over an existing code, so a clash cannot take someone's invite: try another.
  for (let attempt = 1; ; attempt += 1) {
    const token = newInviteCode()
    try {
      await setDoc(doc(requireFirestore(), 'invites', token), {
        kametiId,
        createdBy: managerId,
        status: 'active',
        createdAt: serverTimestamp(),
        expiresAt: Timestamp.fromMillis(Date.now() + INVITE_LIFE_MS),
      })
      return token
    } catch (error) {
      if (attempt === 3 || toAppError(error).code !== 'permission-denied') throw error
    }
  }
}

export async function revokeInvites(kametiId: string, managerId: string): Promise<void> {
  const batch = writeBatch(requireFirestore())
  for (const entry of (await activeInvites(kametiId, managerId)).docs) batch.update(entry.ref, { status: 'revoked' })
  await batch.commit()
}

/** `'started'` = a live link to a Kameti that stopped taking members; undefined = the link is no good. */
export type OpenedInvite = Kameti | 'started' | undefined

/** Opening a link records which invite this user holds; the Rules then let them see the Kameti and join. */
export async function openInvite(token: string, uid: string): Promise<OpenedInvite> {
  const db = requireFirestore()
  const invite = (await getDoc(doc(db, 'invites', token))).data()
  if (!invite || invite.status !== 'active' || (invite.expiresAt as Timestamp).toMillis() <= Date.now()) return undefined
  const kametiId = invite.kametiId as string
  await setDoc(doc(db, 'kametis', kametiId, 'joins', uid), { token, createdAt: serverTimestamp() })
  try {
    return await fetchKameti(kametiId)
  } catch (error) {
    if (toAppError(error).code === 'permission-denied') return 'started'
    throw error
  }
}
