import { database } from '../db/database'
import { isMockMode } from '../config/env'
import type { Kameti } from '../../types/kameti'
import type { KametiId, UserId } from '../../types/common'

/** Invite screen data: the local copy if we have one, otherwise the Kameti fetched by its link id. */
export async function fetchInvite(id: string): Promise<Kameti | undefined> {
  const local = await database.kametis.get(id)
  if (local || isMockMode) return local
  return (await import('../firebase/remoteSync')).fetchKameti(id)
}

/** Join is a server transaction (never queued): two people taking the last spot must not both succeed. */
export async function joinInvite(kameti: Kameti, uid: UserId, displayName: string): Promise<void> {
  if (!isMockMode) await (await import('../firebase/kametiActions')).joinKameti(kameti.id as KametiId, uid, displayName)
  const members = [...kameti.memberIds, uid]
  await database.kametis.put({ ...kameti, memberIds: members, memberOrder: members, memberNames: { ...kameti.memberNames, [uid]: displayName }, updatedAt: new Date().toISOString() })
}
