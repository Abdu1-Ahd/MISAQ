import { database } from '../db/database'
import { queueOperation } from '../sync/intents'
import { requestSyncRun } from '../sync/syncEngine'
import type { UserRepository } from './types'

export const userRepository: UserRepository = {
  getById: (id) => database.users.get(id),
  save: async (profile) => {
    await database.transaction('rw', database.users, database.syncOperations, async () => {
      await database.users.put(profile)
      await queueOperation('saveProfile', profile.id, `saveProfile:${profile.id}`, { profile })
    })
    requestSyncRun()
  },
}
