// Delete my account, against the emulators.
import { expect, test } from '@playwright/test'
import { createKameti, inviteLink, join, newAccount, signIn, synced } from './user'

test('delete account: blocked while unfinished, then signs in again and removes profile and sign-in', async ({ browser }) => {
  const manager = await newAccount(browser, 'Tariq')
  const id = await createKameti(manager, { members: 3 })
  await synced(manager)
  const sara = await newAccount(browser, 'Sara')
  await join(sara, await inviteLink(manager))
  const uid = await sara.page.evaluate(() => localStorage.getItem('misaq-owner'))
  const firestore = 'http://127.0.0.1:8080/v1/projects/demo-misaq/databases/(default)/documents'
  const headers = { Authorization: 'Bearer owner' }
  const status = async (path: string) => (await sara.page.request.get(`${firestore}/${path}`, { headers })).status()
  expect(await status(`users/${uid}`)).toBe(200)

  await sara.page.goto('/profile')
  await sara.page.getByRole('button', { name: 'Delete account' }).click()
  await expect(sara.page.getByRole('alert')).toContainText('has not finished')

  // The Manager deletes the Kameti before it starts.
  await manager.page.goto(`/kameti/${id}/members`)
  await manager.page.getByRole('button', { name: /^Delete/ }).click()
  await manager.page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await synced(manager)

  await sara.page.getByRole('button', { name: 'Delete account' }).click()
  await sara.page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  // In the emulator, signing in again is done without the Google popup.
  await expect(sara.page).toHaveURL(/\/sign-in/)
  expect(await status(`users/${uid}`)).toBe(404)
  expect(await status(`kametis/${id}/joins/${uid}`)).toBe(404)

  // Signing in with the same email is a new account: the old sign-in is gone.
  await signIn(sara)
  await expect(sara.page).toHaveURL(/\/onboarding/)
  expect(await sara.page.evaluate(() => localStorage.getItem('misaq-owner'))).not.toBe(uid)
})
