import { database } from '../db/database'
import { kametiRepository } from './kametiRepository'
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
    // Others see the name stored on the Kameti. The ones I run are renamed here; the ones I joined when the profile is sent.
    for (const kameti of await database.kametis.where('managerId').equals(profile.id).toArray()) {
      const { id, displayName, picture } = profile
      if (kameti.memberNames?.[id] === displayName && (!picture || kameti.memberPictures?.[id] === picture)) continue
      const renamed = { ...kameti, memberNames: { ...kameti.memberNames, [id]: displayName }, ...(picture ? { memberPictures: { ...kameti.memberPictures, [id]: picture } } : {}), updatedAt: new Date().toISOString(), version: kameti.version + 1 }
      await kametiRepository.saveWithSync(renamed, 'updateKameti')
    }
    requestSyncRun()
  },
}
