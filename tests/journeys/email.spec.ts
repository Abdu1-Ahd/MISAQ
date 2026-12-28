// Email and password, against the emulators.
import { expect, test } from '@playwright/test'
import { createKameti, inviteLink, newAccount, phone, synced } from './user'

test('email: sign up from an invite, sign out and back in, ask for a reset, delete with the password', async ({ browser }) => {
  const manager = await newAccount(browser, 'Imran')
  await createKameti(manager, { name: 'Email Circle', members: 3 })
  await synced(manager)
  const link = await inviteLink(manager)

  const sara = await phone(browser, 'Sara')
  const { page } = sara
  const fillEmail = async () => {
    await page.getByRole('radio', { name: 'Email' }).click()
    await page.getByLabel('Email').fill(sara.email)
    await page.getByLabel('Password').fill('secret123')
  }
  await page.goto(link)
  await expect(page).toHaveURL(/\/sign-up$/)
  await page.getByLabel('Your name').fill('Sara')
  await page.getByLabel('Mobile number').fill('0300 1234567')
  await fillEmail()
  await page.getByRole('button', { name: 'Create account' }).click()
  // Your seat leaves the sheet's edge and takes its place on Welcome.
  await expect(page.locator('[data-flight="me"]')).toBeAttached()
  await page.getByRole('button', { name: 'Picture 2' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page, 'returns to the invite').toHaveURL(new RegExp(`${link}$`))
  await expect(page.getByText('Imran invited you.')).toBeVisible()

  const uid = await page.evaluate(() => localStorage.getItem('misaq-owner'))
  const stored = () => page.request.get(`http://127.0.0.1:8080/v1/projects/demo-misaq/databases/(default)/documents/users/${uid}`, { headers: { Authorization: 'Bearer owner' } })
  await expect.poll(async () => (await (await stored()).json()).fields?.picture?.stringValue).toBe('sara')
  expect((await (await stored()).json()).fields.phone.stringValue).toBe('+923001234567')

  await page.goto('/profile')
  const fresh = page.waitForEvent('load')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click()
  await fresh
  await expect(page).toHaveURL(/\/sign-in$/)

  await page.getByRole('radio', { name: 'Email' }).click()
  await page.getByLabel('Email').fill(sara.email)
  await page.getByRole('button', { name: 'Forgot password?' }).click()
  await expect(page.getByRole('status')).toContainText('we sent a link')
  await page.getByLabel('Password').fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Email or password is wrong')
  await page.getByLabel('Password').fill('secret123')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).not.toHaveURL(/\/sign-in/)

  await page.goto('/profile')
  await page.getByRole('button', { name: 'Delete account' }).click()
  await page.getByRole('dialog').getByLabel('Password').fill('secret123')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL(/\/sign-(in|up)/)
  expect((await stored()).status()).toBe(404)
})
