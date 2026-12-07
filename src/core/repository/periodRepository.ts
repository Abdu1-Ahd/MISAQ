import { database } from '../db/database'
import { getCurrentPeriodRecord, liveQuery } from '../db/queries'
import { enqueue } from '../sync/syncQueue'
import { requestSyncRun } from '../sync/syncEngine'
import { AppError } from '../errors/AppError'
import { getTurnTimeline, isComplete, periodFromTurn } from '../engine/kametiEngine'
import { queueOperation } from '../sync/intents'
import type { PeriodRepository, Observe } from './types'
import type { SyncOperationId } from '../../types/common'

export const periodRepository: PeriodRepository = {
  getCurrentPeriod: (kametiId) => getCurrentPeriodRecord(kametiId),
  getPeriods: async (kametiId) => {
    const periods = await database.periods.where('kametiId').equals(kametiId).sortBy('periodIndex')
    return periods
  },
  savePeriod: async (period) => {
    await database.periods.put(period)
  },
  setPayment: async (kametiId, periodId, uid, status, baseVersion) => {
    const nowIso = new Date().toISOString()
    await database.transaction('rw', database.periods, database.syncOperations, async () => {
      const period = await database.periods.get(periodId)
      if (!period) throw new AppError('validation', 'This period does not exist yet.')
      await database.periods.update(periodId, {
        payments: { ...period.payments, [uid]: { status, updatedAt: nowIso, updatedBy: period.managerId } },
      })
      // Same dedupe key collapses rapid toggles to the latest queued value (plan §15.7).
      await enqueue({
        id: crypto.randomUUID() as SyncOperationId,
        type: 'markPayment',
        aggregateId: kametiId,
        dedupeKey: `markPayment:${periodId}:${uid}`,
        payload: { kametiId, periodId, uid, status, by: period.managerId },
        localVersion: baseVersion,
        retryCount: 0,
        status: 'queued',
        createdAt: nowIso,
        nextRetryAt: nowIso,
      })
    })
    requestSyncRun()
  },
  observeCurrentPeriod: (kametiId) => liveQuery(() => getCurrentPeriodRecord(kametiId)),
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
        await queueOperation('updateKameti', kameti.id, `updateKameti:${kameti.id}`, { kameti: completed }, completed.version)
      }
    })
    requestSyncRun()
  },
}

export type { Observe }
