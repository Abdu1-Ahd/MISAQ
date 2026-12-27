import { expect, test } from '@playwright/test'
import { createRunning, inviteLink, join, newAccount, synced } from './user'

test('a Kameti already running: added part-way, and a member sees their turn', async ({ browser }) => {
  const manager = await newAccount(browser, 'Rana')
  // Eight days ago, weekly: one turn over, the second running.
  const firstTurn = new Date(Date.now() - 8 * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' })
  const id = await createRunning(manager, 'Old Friends', firstTurn)
  await synced(manager)
  const link = await inviteLink(manager)
  const sana = await newAccount(browser, 'Sana')
  await join(sana, link)
  const usman = await newAccount(browser, 'Usman')
  await join(usman, link)

  await manager.page.getByRole('link', { name: 'Set the turns' }).click()
  await expect(manager.page.getByText('Got it')).toHaveCount(1)
  await manager.page.getByRole('button', { name: 'Next' }).click()
  await manager.page.getByRole('button', { name: 'All correct' }).click()
  await manager.page.getByRole('button', { name: 'Sana paid' }).click()
  await manager.page.getByRole('button', { name: 'Add Kameti' }).click()
  await manager.page.getByRole('dialog').getByRole('button', { name: 'Add Kameti' }).click()
  await expect(manager.page).toHaveURL(new RegExp(`/kameti/${id}/(manager|payments)$`))
  await synced(manager)

  await sana.page.goto(`/kameti/${id}/contributor`)
  await expect(sana.page.getByRole('region', { name: 'Your payment' })).toContainText('Recorded by Rana')
  await usman.page.goto(`/kameti/${id}/contributor`)
  await expect(usman.page.getByRole('region', { name: 'Your payment' })).toContainText('Pay Rs 10,000')
})
