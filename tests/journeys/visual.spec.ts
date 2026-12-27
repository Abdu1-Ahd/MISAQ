// What it looks like with awkward real data: long and Urdu names, emoji, huge amounts, 100 members, small and wide screens.
// Screenshots go to test-results/screens for a person to look at.
import { expect, test } from '@playwright/test'
import { inviteLink, join, newAccount, overflowsSideways, phones, start, synced, type User } from './user'

const SIZES = [
  { width: 320, height: 640 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]
const MOBILE = { deviceScaleFactor: 1 }

test.afterEach(({}, info) => {
  for (const user of phones.splice(0)) for (const problem of new Set(user.problems)) console.log(`[${info.title.split(' ')[0]} ${user.name}] ${problem}`)
})

async function look(user: User, label: string, path: string) {
  for (const size of SIZES) {
    await user.page.setViewportSize(size)
    await user.page.goto(path)
    await expect(user.page.getByRole('heading').first()).toBeVisible()
    // Data loaded, fonts in, entry animations over (a spinner's never ends).
    await expect(user.page.locator('[aria-busy="true"], [aria-label="Loading"]')).toHaveCount(0)
    await user.page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity).map((animation) => animation.finished))
    })
    expect.soft(await overflowsSideways(user), `${label} scrolls sideways at ${size.width}px`).toBe(false)
    await user.page.screenshot({ path: `test-results/screens/${label}-${size.width}.png` })
  }
}

async function createBig(user: User, name: string) {
  const { page } = user
  await page.goto('/kameti/create')
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('radio', { name: 'Other' }).or(page.getByRole('button', { name: 'Other' })).click()
  await page.getByLabel('Amount', { exact: true }).fill('10000000')
  await page.getByRole('button', { name: 'Next' }).click()
  const spots = page.getByRole('group', { name: 'Members' }).getByRole('status')
  for (let value = Number(await spots.innerText()); value > 4; value -= 1) await page.getByRole('button', { name: 'Fewer members' }).click()
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page).toHaveURL(/\/members$/)
  return page.url().split('/').at(-2)!
}

test('V1 awkward names and the largest amount', async ({ browser }) => {
  test.setTimeout(240_000)
  const manager = await newAccount(browser, 'Muhammad Abdul-Rehman Siddiqui Chaudhry', '/dashboard', MOBILE)
  const id = await createBig(manager, 'Gulshan-e-Iqbal Block 13 Neighbours and Family Savings 2027')
  await synced(manager)
  const link = await inviteLink(manager)
  const members = []
  for (const name of ['محمد علی خان', 'Sana 🌸✨', 'Abdurrehmanmuhammadsiddiquichaudhrysahibzada']) {
    const member = await newAccount(browser, name, '/dashboard', MOBILE)
    await join(member, link)
    members.push(member)
  }
  await expect(manager.page.getByText('All 4 joined')).toBeVisible()
  await look(manager, 'start', `/kameti/${id}/start`)
  const longest = 'Abdurrehmanmuhammadsiddiquichaudhrysahibzada'
  const reachable = async (path: string, button: string, role: 'button' | 'combobox' = 'button') => {
    await manager.page.setViewportSize(SIZES[0]!)
    await manager.page.goto(path)
    const target = manager.page.getByRole(role, { name: button })
    await expect(target).toBeAttached()
    const box = (await target.boundingBox())!
    expect.soft(box.x + box.width, `V1 right edge of "${button.slice(0, 12)}…" on a 320px screen`).toBeLessThanOrEqual(320)
  }
  await reachable(`/kameti/${id}/start`, `Position of ${longest}`, 'combobox')
  await start(manager, id)
  await synced(manager)
  await manager.page.goto(`/kameti/${id}/members`)
  await manager.page.getByRole('button', { name: new RegExp(`^${longest}`) }).click()
  await reachable(manager.page.url(), `Remove ${longest}`)
  for (const [label, path] of [
    ['dashboard', '/dashboard'],
    ['manager', `/kameti/${id}/manager`],
    ['payments', `/kameti/${id}/payments`],
    ['payments-list', `/kameti/${id}/payments?view=list`],
    ['members', `/kameti/${id}/members`],
  ] as const)
    await look(manager, label, path)
  await look(members[0]!, 'contributor', `/kameti/${id}/contributor`)
  await look(members[2]!, 'turns', `/kameti/${id}/turns`)
})

test('V2 a Kameti of 100', async ({ browser }) => {
  test.setTimeout(240_000)
  const manager = await newAccount(browser, 'Hundred', '/dashboard', MOBILE)
  const id = await createBig(manager, 'Hundred Strong')
  await synced(manager)
  // Ninety-nine people joining by hand would take an hour; write them into the local test database directly.
  const document = `http://127.0.0.1:8080/v1/projects/demo-misaq/databases/(default)/documents/kametis/${id}`
  const headers = { Authorization: 'Bearer owner' }
  const stored = (await (await manager.page.request.get(document, { headers })).json()) as { fields: { managerId: { stringValue: string } } }
  const uids = [stored.fields.managerId.stringValue, ...Array.from({ length: 99 }, (_, index) => `filler-${index + 1}`)]
  const response = await manager.page.request.patch(`${document}?updateMask.fieldPaths=memberCap&updateMask.fieldPaths=memberIds&updateMask.fieldPaths=memberNames`, {
    headers,
    data: {
      fields: {
        memberCap: { integerValue: '100' },
        memberIds: { arrayValue: { values: uids.map((uid) => ({ stringValue: uid })) } },
        memberNames: { mapValue: { fields: Object.fromEntries(uids.map((uid, index) => [uid, { stringValue: index ? `Member Number ${index}` : 'Hundred' }])) } },
      },
    },
  })
  expect(response.ok()).toBe(true)
  await manager.page.goto(`/kameti/${id}/members`)
  await expect(manager.page.getByText('All 100 joined')).toBeVisible()
  await look(manager, 'hundred-start', `/kameti/${id}/start`)
  await start(manager, id)
  await synced(manager)
  for (const [label, path] of [
    ['hundred-dashboard', '/dashboard'],
    ['hundred-manager', `/kameti/${id}/manager`],
    ['hundred-payments', `/kameti/${id}/payments`],
    ['hundred-payments-list', `/kameti/${id}/payments?view=list`],
    ['hundred-turns', `/kameti/${id}/turns`],
  ] as const)
    await look(manager, label, path)
  // A hundred monthly turns span years, and the dates say which.
  await expect(manager.page.getByText(new RegExp(`^\\d+ \\w{3} ${new Date().getFullYear() + 2}$`)).first()).toBeAttached()
})
