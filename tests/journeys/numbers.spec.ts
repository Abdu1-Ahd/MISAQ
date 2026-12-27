// Who can see a phone number: only people in the same Kameti, for as long as they are in it.
import { expect, test } from '@playwright/test'
import { createKameti, inviteLink, join, newAccount, onboard, phone, signIn, synced, type User } from './user'

/** What the server holds, read as the owner of the emulator. */
async function numbers(user: User, id: string): Promise<string[]> {
  const url = `http://127.0.0.1:8080/v1/projects/demo-misaq/databases/(default)/documents/kametis/${id}/contacts`
  const body = (await (await user.page.request.get(url, { headers: { Authorization: 'Bearer owner' } })).json()) as { documents?: { fields: { phone: { stringValue: string } } }[] }
  return (body.documents ?? []).map((entry) => entry.fields.phone.stringValue).sort()
}

const person = async (user: User, name: string) => {
  await user.page.goto('/dashboard')
  await user.page.getByRole('button', { name, exact: true }).click()
}

test('a number is seen inside the Kameti, follows a change, and goes with the person', async ({ browser }) => {
  const manager = await newAccount(browser, 'Kiran')
  const id = await createKameti(manager, { name: 'Numbers', members: 3 })
  await synced(manager)
  const link = await inviteLink(manager)

  const omar = await phone(browser, 'Omar')
  await omar.page.goto('/dashboard')
  await signIn(omar)
  await onboard(omar, '03111111111')
  await join(omar, link)
  const zara = await newAccount(browser, 'Zara')
  await join(zara, link)
  await expect.poll(() => numbers(manager, id)).toEqual(['+923001234567', '+923001234567', '+923111111111'])

  await person(zara, 'Omar')
  await expect(zara.page.getByRole('link', { name: 'Call Omar' })).toHaveAttribute('href', 'tel:+923111111111')
  await expect(zara.page.getByText('0311 1111111')).toBeVisible()

  await omar.page.goto('/profile')
  await omar.page.getByLabel(/mobile/i).fill('03222222222')
  await omar.page.getByRole('button', { name: 'Save' }).click()
  await synced(omar)
  await expect.poll(() => numbers(manager, id)).toContain('+923222222222')
  await person(zara, 'Omar')
  await expect(zara.page.getByText('0322 2222222')).toBeVisible()

  await manager.page.goto(`/kameti/${id}/members`)
  await manager.page.getByRole('button', { name: 'Remove Omar' }).click()
  await manager.page.getByRole('button', { name: 'Remove', exact: true }).click()
  await synced(manager)
  await expect.poll(() => numbers(manager, id)).toEqual(['+923001234567', '+923001234567'])
  await omar.page.goto('/dashboard')
  await expect(omar.page.getByText('Your circle starts here')).toBeVisible()

  for (const user of [manager, omar, zara]) expect.soft(user.problems, `${user.name} console`).toEqual([])
})
