import { database } from '../db/database'
import { isMockMode } from '../config/env'
import type { OpenedInvite } from '../firebase/invites'
import type { Kameti } from '../../types/kameti'
import type { KametiId, UserId } from '../../types/common'

export type { OpenedInvite }

const invites = () => import('../firebase/invites')

/** Invite screen data. Mock mode has no server, so there the link token is the Kameti id. */
export async function fetchInvite(token: string, uid: UserId): Promise<OpenedInvite> {
  if (isMockMode) return database.kametis.get(token)
  return (await invites()).openInvite(token, uid)
}

/** The Manager's link token (needs a connection). */
export async function inviteToken(kameti: Kameti): Promise<string> {
  if (isMockMode) return kameti.id
  return (await invites()).currentInvite(kameti.id, kameti.managerId)
}

/** Turns the old link off and makes a new one (PRD F-42). */
export async function replaceInvite(kameti: Kameti): Promise<string> {
  if (!isMockMode) await (await invites()).revokeInvites(kameti.id, kameti.managerId)
  return inviteToken(kameti)
}

/** Join is a server transaction (never queued): two people taking the last spot must not both succeed. */
export async function joinInvite(kameti: Kameti, uid: UserId, displayName: string): Promise<void> {
  const picture = (await database.users.get(uid))?.picture
  if (!isMockMode) await (await import('../firebase/kametiActions')).joinKameti(kameti.id as KametiId, uid, displayName, picture)
  const members = [...kameti.memberIds, uid]
  await database.kametis.put({ ...kameti, memberIds: members, memberOrder: members, memberNames: { ...kameti.memberNames, [uid]: displayName }, ...(picture ? { memberPictures: { ...kameti.memberPictures, [uid]: picture } } : {}), updatedAt: new Date().toISOString() })
}
