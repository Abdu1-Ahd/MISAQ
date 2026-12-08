import { database } from '../db/database'
import { liveQuery } from '../db/queries'
import { queueOperation } from '../sync/intents'
import { requestSyncRun } from '../sync/syncEngine'
import type { KametiDetail, KametiRepository, Observe } from './types'
import type { Kameti } from '../../types/kameti'
import type { KametiId, UserId } from '../../types/common'

async function dashboardFor(userId: UserId): Promise<Kameti[]> {
  const [managed, member] = await Promise.all([
    database.kametis.where('managerId').equals(userId).toArray(),
    database.kametis.where('memberIds').equals(userId).toArray(),
  ])
  return [...new Map([...managed, ...member].map((kameti) => [kameti.id, kameti])).values()]
}

async function detailOf(kameti: Kameti): Promise<KametiDetail> {
  const [periods, profiles] = await Promise.all([
    database.periods.where('kametiId').equals(kameti.id).sortBy('periodIndex'),
    database.users.bulkGet([...new Set([kameti.managerId, ...kameti.memberIds])]),
  ])
  const users = Object.fromEntries(profiles.filter((profile) => profile !== undefined).map((profile) => [profile.id, profile]))
  return { kameti, periods, users }
}

export const kametiRepository: KametiRepository = {
  // Rules forbid deleting documents: the server copy is hidden with deleted=true, the local copy is dropped.
  remove: async (id) => {
    const kameti = await database.kametis.get(id)
    if (!kameti) return
    await database.transaction('rw', database.kametis, database.periods, database.syncOperations, async () => {
      await queueOperation('updateKameti', id, `updateKameti:${id}:${kameti.status}`, { kameti: { ...kameti, deleted: true } }, kameti.version)
      await database.periods.where('kametiId').equals(id).delete()
      await database.kametis.delete(id)
    })
    requestSyncRun()
  },
  observeDetail: (id) =>
    liveQuery(async () => {
      const kameti = await database.kametis.get(id)
      return kameti ? detailOf(kameti) : undefined
    }),
  observeDashboardDetails: (userId) => liveQuery(async () => Promise.all((await dashboardFor(userId)).map(detailOf))),
  getById: (id: KametiId) => database.kametis.get(id),
  save: async (kameti) => {
    await database.kametis.put(kameti)
  },
  saveWithSync: async (kameti, operation, members) => {
    await database.transaction('rw', database.kametis, database.syncOperations, async () => {
      await database.kametis.put(kameti)
      // Status is part of the key so an edit made after Start cannot replace (and jump behind) one made before it.
      await queueOperation(operation, kameti.id, `${operation}:${kameti.id}:${kameti.status}`, { kametiId: kameti.id, kameti, members, memberOrder: kameti.memberOrder, firstTurnDate: kameti.firstTurnDate, memberCap: kameti.memberCap }, kameti.version)
    })
    requestSyncRun()
  },
  observeDashboard: (userId) => liveQuery(() => dashboardFor(userId)),
}

export type { KametiDetail, Observe }
