import { database } from '../db/database'
import { requestSyncRun } from '../sync/syncEngine'
import { AppError } from '../errors/AppError'
import { getTurnTimeline, periodFromTurn } from '../engine/kametiEngine'
import { queueOperation } from '../sync/intents'
import type { PeriodRepository } from './types'
import type { Kameti } from '../../types/kameti'

export const periodRepository: PeriodRepository = {
  setPayment: async (kametiId, periodId, uid, status, baseVersion) => {
    const nowIso = new Date().toISOString()
    await database.transaction('rw', database.periods, database.syncOperations, async () => {
      const period = await database.periods.get(periodId)
      if (!period) throw new AppError('validation', 'This period does not exist yet.')
      await database.periods.update(periodId, {
        payments: { ...period.payments, [uid]: { status, updatedAt: nowIso, updatedBy: period.managerId } },
        history: [...(period.history ?? []), { uid, status, at: nowIso, by: period.managerId }],
      })
      // Same dedupe key collapses rapid toggles to the latest queued value (plan §15.7).
      await queueOperation('markPayment', kametiId, `markPayment:${periodId}:${uid}`, { kametiId, periodId, uid, status, by: period.managerId, at: nowIso }, baseVersion)
    })
    requestSyncRun()
  },
  ensurePeriods: async (kameti, now) => {
    if (kameti.status !== 'active') return
    await database.transaction('rw', database.periods, database.syncOperations, () => addStarted(kameti, now))
    requestSyncRun()
  },
  start: async (kameti, paid = {}) => {
    const now = new Date()
    const nowIso = now.toISOString()
    // One transaction: the app's own turn-maker must not slip in and leave everyone unpaid.
    await database.transaction('rw', database.kametis, database.periods, database.syncOperations, async () => {
      await database.kametis.put(kameti)
      await queueOperation('startKameti', kameti.id, `startKameti:${kameti.id}:${kameti.status}`, { kametiId: kameti.id, kameti, memberOrder: kameti.memberOrder, firstTurnDate: kameti.firstTurnDate, memberCap: kameti.memberCap }, kameti.version)
      await addStarted(kameti, now)
      for (const period of await database.periods.where('kametiId').equals(kameti.id).toArray()) {
        const uids = (paid[period.periodIndex] ?? []).filter((uid) => period.memberIds.includes(uid))
        if (!uids.length) continue
        const by = period.managerId
        await database.periods.update(period.id, {
          payments: { ...period.payments, ...Object.fromEntries(uids.map((uid) => [uid, { status: 'paid' as const, updatedAt: nowIso, updatedBy: by }])) },
          history: uids.map((uid) => ({ uid, status: 'paid' as const, at: nowIso, by })),
        })
        await queueOperation('markPayment', kameti.id, `markPayment:${period.id}:start`, { kametiId: kameti.id, periodId: period.id, uids, status: 'paid', by, at: nowIso }, kameti.version)
      }
    })
    requestSyncRun()
  },
}

/** Records for every turn that has begun and has none, all Pending. Call inside a transaction. */
async function addStarted(kameti: Kameti, now: Date): Promise<void> {
  const nowIso = now.toISOString()
  const started = getTurnTimeline(kameti, now).filter((turn) => turn.state !== 'upcoming')
  const existing = new Set((await database.periods.where('kametiId').equals(kameti.id).toArray()).map((period) => period.periodIndex))
  const missing = started
    .filter((turn) => !existing.has(turn.periodIndex))
    .map((turn) => ({
      ...periodFromTurn(kameti, turn, nowIso),
      payments: Object.fromEntries(kameti.memberOrder.map((member) => [member, { status: 'pending' as const }])),
    }))
  if (missing.length) await database.periods.bulkPut(missing)
  for (const period of missing) await queueOperation('savePeriod', kameti.id, `savePeriod:${period.id}`, { period }, kameti.version)
}
