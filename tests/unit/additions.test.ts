// Reminder text, payment history records and account deletion.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { database } from '../../src/core/db/database'
import { periodConverter } from '../../src/core/firebase/converters'
import { accountBlocker, deleteAccount } from '../../src/core/repository/authService'
import { periodRepository } from '../../src/core/repository/periodRepository'
import { queueOperation } from '../../src/core/sync/intents'
import { reminderText } from '../../src/features/kameti-manager-view/reminder'
import type { Kameti, Period } from '../../src/types/kameti'
import type { UserId } from '../../src/types/common'

const auth = vi.hoisted(() => ({ reauthenticate: vi.fn(), deleteSignIn: vi.fn() }))
const server = vi.hoisted(() => ({ myKametis: vi.fn(), removeMyDocuments: vi.fn() }))
vi.mock('../../src/core/config/env', () => ({ isMockMode: false }))
vi.mock('../../src/core/firebase/auth', () => auth)
vi.mock('../../src/core/firebase/account', () => server)

const ME = 'me' as UserId
const kameti = (overrides: Partial<Kameti> = {}): Kameti => ({
  id: 'k1' as Kameti['id'],
  name: 'Family',
  managerId: ME,
  amount: 1000,
  frequencyValue: 1,
  frequencyUnit: 'months',
  memberCap: 2,
  memberIds: [ME],
  memberOrder: [ME],
  status: 'active',
  firstTurnDate: '2020-01-14T19:00:00.000Z',
  version: 1,
  schemaVersion: 1,
  createdAt: '2020-01-01T00:00:00.000Z',
  updatedAt: '2020-01-01T00:00:00.000Z',
  ...overrides,
})
const open = () => kameti({ status: 'processing', firstTurnDate: undefined })
const profile = { id: ME, displayName: 'Me', email: 'me@x.pk', phone: '+923001234567', onboardingComplete: true, createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z' }

beforeEach(async () => {
  await Promise.all(database.tables.map((table) => table.clear()))
  vi.stubGlobal('navigator', { onLine: true })
  auth.reauthenticate.mockReset().mockResolvedValue(undefined)
  auth.deleteSignIn.mockReset().mockResolvedValue(undefined)
  server.myKametis.mockReset().mockResolvedValue([])
  server.removeMyDocuments.mockReset().mockResolvedValue(undefined)
})

describe('reminderText', () => {
  it('says how many paid and who is still due', () => {
    expect(reminderText('December', 7, 10, ['Ali', 'Sana', 'Bilal'])).toBe('December: 7 of 10 paid. Still due: Ali, Sana, Bilal.')
  })
})

describe('payment history', () => {
  const stored = (extra: object) =>
    periodConverter.fromFirestore({
      data: () => ({ id: 'k1-0', kametiId: 'k1', periodIndex: 0, turnHolderUid: ME, managerId: ME, memberIds: [ME], startDate: '2026-01-01T00:00:00.000Z', endDate: '2026-02-01T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z', payments: {}, ...extra }),
    })
  const entry = { uid: ME, status: 'paid', at: '2026-01-05T10:00:00.000Z', by: ME }

  it('is read when there, and records without it or with a damaged entry still load', () => {
    expect(stored({}).history).toBeUndefined()
    expect(stored({ history: [entry] }).history).toEqual([entry])
    expect(stored({ history: [entry, { uid: 5 }, 'x'] }).history).toEqual([entry])
    expect(stored({ history: 'broken' }).history).toBeUndefined()
  })

  it('a payment marked on this phone is logged at once, with the time it was tapped', async () => {
    await database.periods.put(stored({}) as Period)
    await periodRepository.setPayment('k1' as Kameti['id'], 'k1-0' as Period['id'], ME, 'paid', 1)
    const [logged] = (await database.periods.get('k1-0'))!.history!
    expect(logged).toMatchObject({ uid: ME, status: 'paid', by: ME })
    const [operation] = await database.syncOperations.toArray()
    expect(operation!.payload).toMatchObject({ at: logged!.at })
  })
})

describe('delete account', () => {
  const blockedByKameti = /has not finished/

  it('needs the internet', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    expect(await accountBlocker(ME)).toMatch(/internet/)
  })

  it('waits for unsent changes, so none can bring the profile back', async () => {
    await queueOperation('saveProfile', ME, `saveProfile:${ME}`, { profile })
    expect(await accountBlocker(ME)).toMatch(/not saved online/)
    await expect(deleteAccount(ME)).rejects.toThrow(/not saved online/)
    expect(server.removeMyDocuments).not.toHaveBeenCalled()
  })

  it('is blocked by an unfinished Kameti on the server, even if this phone knows nothing of it', async () => {
    server.myKametis.mockResolvedValue([{ id: 'k1', deleted: false, kameti: open() }])
    expect(await accountBlocker(ME)).toMatch(blockedByKameti)
  })

  it('is blocked by an unfinished Kameti on this phone, and by one the server copy of which cannot be read', async () => {
    await database.kametis.put(open())
    expect(await accountBlocker(ME)).toMatch(blockedByKameti)
    await database.kametis.clear()
    server.myKametis.mockResolvedValue([{ id: 'k1', deleted: false }])
    expect(await accountBlocker(ME)).toMatch(blockedByKameti)
  })

  it('is allowed when everything is finished or deleted', async () => {
    await database.kametis.put(kameti())
    server.myKametis.mockResolvedValue([{ id: 'k1', deleted: false, kameti: kameti() }, { id: 'k2', deleted: true, kameti: open() }])
    expect(await accountBlocker(ME)).toBeNull()
  })

  it('removes documents, then the sign-in, then local data', async () => {
    await database.users.put(profile)
    server.myKametis.mockResolvedValue([{ id: 'k1', deleted: false, kameti: kameti() }])
    const steps: string[] = []
    auth.reauthenticate.mockImplementation(async () => void steps.push('reauth'))
    server.removeMyDocuments.mockImplementation(async () => void steps.push('documents'))
    auth.deleteSignIn.mockImplementation(async () => void steps.push('sign-in'))
    await deleteAccount(ME)
    expect(steps).toEqual(['reauth', 'documents', 'sign-in'])
    expect(server.removeMyDocuments).toHaveBeenCalledWith(ME, ['k1'])
    expect(await database.users.count()).toBe(0)
  })

  it('deletes nothing when the Google sign-in is cancelled or a Kameti turned up meanwhile', async () => {
    await database.users.put(profile)
    auth.reauthenticate.mockRejectedValueOnce(new Error('popup closed'))
    await expect(deleteAccount(ME)).rejects.toThrow('popup closed')
    server.myKametis.mockResolvedValue([{ id: 'k1', deleted: false, kameti: open() }])
    await expect(deleteAccount(ME)).rejects.toThrow(blockedByKameti)
    expect(server.removeMyDocuments).not.toHaveBeenCalled()
    expect(auth.deleteSignIn).not.toHaveBeenCalled()
    expect(await database.users.count()).toBe(1)
  })

  it('keeps local data if the sign-in cannot be removed, so it can be tried again', async () => {
    await database.users.put(profile)
    auth.deleteSignIn.mockRejectedValueOnce(new Error('network'))
    await expect(deleteAccount(ME)).rejects.toThrow('network')
    expect(await database.users.count()).toBe(1)
    await deleteAccount(ME)
    expect(await database.users.count()).toBe(0)
  })
})
