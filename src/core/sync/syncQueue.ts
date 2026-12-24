import { SYNC_RETRY_MAX_DELAY_MS } from '../config/constants'
import { database } from '../db/database'
import { settingsOf, type KametiPatch, type MemberChanges, type SyncOperation } from './sync.types'
import type { Kameti } from '../../types/kameti'

type Changes = { members?: MemberChanges; patch?: KametiPatch; kameti?: Kameti }
const membersOf = (operation: SyncOperation) => (operation.payload as Changes | undefined)?.members
const patchOf = (operation: SyncOperation) => {
	if (operation.type !== 'updateKameti') return undefined
	const { patch, kameti } = (operation.payload ?? {}) as Changes
	return patch ?? (kameti && settingsOf(kameti))
}

export const enqueue = async (operation: SyncOperation): Promise<void> => {
	const normalized: SyncOperation = { ...operation, status: operation.status === 'synced' ? 'queued' : operation.status }
	await database.transaction('rw', database.syncOperations, async () => {
		// The newer value replaces an unsent or failed one, so a later retry cannot bring the old value back.
		const key = [normalized.type, normalized.aggregateId, normalized.dedupeKey]
		const replaced = database.syncOperations.where('[type+aggregateId+dedupeKey+status]').anyOf([[...key, 'queued'], [...key, 'failed']])
		const earlier = await replaced.sortBy('createdAt')
		await replaced.delete()
		// Member and setting changes are not whole values: keep the ones that were never sent.
		const members: MemberChanges = Object.assign({}, ...earlier.map(membersOf), membersOf(normalized))
		const patch: KametiPatch = Object.assign({}, ...earlier.map(patchOf), patchOf(normalized))
		const merged = { ...(Object.keys(members).length ? { members } : {}), ...(Object.keys(patch).length ? { patch } : {}) }
		await database.syncOperations.put(earlier.length ? { ...normalized, payload: { ...(normalized.payload as object), ...merged } } : normalized)
	})
}

/** Only a retry waits, and never longer than the longest backoff: a time further off means the phone clock was moved back. */
const isWaiting = ({ retryCount, nextRetryAt }: SyncOperation, now: string): boolean =>
	retryCount > 0 && nextRetryAt > now && Date.parse(nextRetryAt) - Date.parse(now) <= SYNC_RETRY_MAX_DELAY_MS

export const claimOperation = async (id: SyncOperation['id'], now: string): Promise<SyncOperation | undefined> => database.transaction('rw', database.syncOperations, async () => {
	const operation = await database.syncOperations.get(id)
	if (!operation || operation.status !== 'queued' || isWaiting(operation, now)) return undefined
	await database.syncOperations.update(id, { status: 'syncing' })
	return { ...operation, status: 'syncing' }
})

export const pendingOperations = async (now = new Date().toISOString()): Promise<SyncOperation[]> => {
	const operations = await database.syncOperations.where('status').equals('queued').toArray()
	return operations.filter((operation) => !isWaiting(operation, now)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}
