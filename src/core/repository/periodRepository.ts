import { database } from '../db/database'
import { requestSyncRun } from '../sync/syncEngine'
import { AppError } from '../errors/AppError'
import { getTurnTimeline, isComplete, periodFromTurn } from '../engine/kametiEngine'
import { queueOperation } from '../sync/intents'
import type { PeriodRepository } from './types'

export const periodRepository: PeriodRepository = {
  setPayment: async (kametiId, periodId, uid, status, baseVersion) => {
    const nowIso = new Date().toISOString()
    await database.transaction('rw', database.periods, database.syncOperations, async () => {
      const period = await database.periods.get(periodId)
      if (!period) throw new AppError('validation', 'This period does not exist yet.')
      await database.periods.update(periodId, {
        payments: { ...period.payments, [uid]: { status, updatedAt: nowIso, updatedBy: period.managerId } },
      })
      // Same dedupe key collapses rapid toggles to the latest queued value (plan §15.7).
      await queueOperation('markPayment', kametiId, `markPayment:${periodId}:${uid}`, { kametiId, periodId, uid, status, by: period.managerId }, baseVersion)
    })
    requestSyncRun()
  },
  ensurePeriods: async (kameti, now) => {
    if (kameti.status !== 'active') return
    const nowIso = now.toISOString()
    const started = getTurnTimeline(kameti, now).filter((turn) => turn.state !== 'upcoming')
    await database.transaction('rw', database.periods, database.kametis, database.syncOperations, async () => {
      const existing = new Set((await database.periods.where('kametiId').equals(kameti.id).toArray()).map((period) => period.periodIndex))
      const missing = started
        .filter((turn) => !existing.has(turn.periodIndex))
        .map((turn) => ({
          ...periodFromTurn(kameti, turn, nowIso),
          payments: Object.fromEntries(kameti.memberOrder.map((member) => [member, { status: 'pending' as const }])),
        }))
      if (missing.length) await database.periods.bulkPut(missing)
      for (const period of missing) await queueOperation('savePeriod', kameti.id, `savePeriod:${period.id}`, { period }, kameti.version)
      if (isComplete(kameti, now)) {
        const completed = { ...kameti, status: 'completed' as const, updatedAt: nowIso, version: kameti.version + 1 }
        await database.kametis.put(completed)
        await queueOperation('updateKameti', kameti.id, `updateKameti:${kameti.id}:completed`, { kameti: completed }, completed.version)
      }
    })
    requestSyncRun()
  },
}
