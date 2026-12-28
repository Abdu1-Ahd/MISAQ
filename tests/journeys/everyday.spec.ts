// What a Manager and members do in an ordinary month, each on their own phone.
import { expect, test } from '@playwright/test'
import { createKameti, inviteLink, join, newAccount, onboard, overflowsSideways, payer, removeMember, phone, signIn, start, synced, type User } from './user'

test('A1 first visit: when Google cannot be reached, the message is in plain words', async ({ browser }) => {
  const user = await phone(browser, 'Ayesha')
  await user.page.goto('/')
  await expect(user.page).toHaveURL(/\/sign-up$/)
  await user.page.getByLabel('Your name').fill('Ayesha')
  await user.page.getByLabel('Mobile number').fill('03001234567')
  // The harness blocks every outside address, as a bad network or an ad blocker would block Google's script.
  await user.page.getByRole('button', { name: 'Continue with Google' }).click()
  await expect(user.page.getByRole('alert')).toBeVisible()
  await expect(user.page.getByRole('alert')).not.toContainText(/firebase|auth\//i)
})

test('B1–F3 a Kameti from creation to the first payments', async ({ browser }) => {
  const manager = await newAccount(browser, 'Imran')
  const id = await createKameti(manager, { name: 'Gulshan Family', members: 3 })
  await synced(manager)
  const link = await inviteLink(manager)

  // B: Sara taps the WhatsApp link before ever using the app.
  const sara = await phone(browser, 'Sara')
  await sara.page.goto(link)
  await expect(sara.page).toHaveURL(/\/sign-up$/)
  await signIn(sara)
  await onboard(sara)
  await expect(sara.page, 'C1 returns to the invite after sign-up').toHaveURL(new RegExp(`${link}$`))
  await expect(sara.page.getByText('Imran invited you.')).toBeVisible()
  await sara.page.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(sara.page.getByRole('heading', { name: 'You have your seat' })).toBeVisible()
  await expect(manager.page.getByText('2/3'), 'C2 Manager sees Sara arrive without reloading').toBeVisible()

  const bilal = await newAccount(browser, 'Bilal')
  await join(bilal, link)
  await expect(manager.page.getByText(/^All \d+ joined$/)).toBeVisible()

  const late = await newAccount(browser, 'Late')
  await late.page.goto(link)
  await expect(late.page.getByRole('heading', { name: 'Every seat is taken' }), 'C3 a fourth person is turned away').toBeVisible()

  // D: start
  await start(manager, id)
  await synced(manager)
  await expect(sara.page.getByText('until your turn'), 'D1 Sara sees her turn without reloading').toBeVisible()
  await expect(sara.page.getByRole('region', { name: 'Your payment' })).toContainText('Pay Rs')

  await late.page.goto(link)
  await expect(late.page.getByRole('heading', { name: 'This Kameti has already started' }), 'D2 old link after Start').toBeVisible()

  // E: collect money
  await manager.page.goto(`/kameti/${id}/payments`)
  await payer(manager, 'Sara', 'pending').click()
  await expect(sara.page.getByRole('region', { name: 'Your payment' }), 'E1 Sara sees Paid live').toContainText('Recorded by Imran')
  await manager.page.getByRole('button', { name: 'Undo' }).click()
  await expect(sara.page.getByRole('region', { name: 'Your payment' }), 'E2 Undo reaches Sara').toContainText('Pay Rs')
  await payer(manager, 'Sara', 'pending').click()
  await synced(manager)
  await expect(sara.page.getByRole('heading', { name: 'You get Rs 30,000' }), 'E3 once paid, the screen says what she gets').toBeVisible()

  // F: what members can see and do
  await sara.page.getByRole('link', { name: 'All turns' }).click()
  await sara.page.getByRole('link', { name: 'History' }).click()
  await expect(sara.page.getByRole('listitem').filter({ hasText: 'Imran' }).first()).toBeVisible()
  await sara.page.goto('/dashboard')
  await expect(sara.page.getByRole('link', { name: /Gulshan Family/ })).toContainText('Paid')
  await sara.page.goto(`/kameti/${id}/payments`)
  await expect(sara.page.getByText('You don’t have a seat here'), 'F2 member cannot open payments').toBeVisible()
  for (const user of [manager, sara, bilal]) expect.soft(user.problems, `${user.name} console`).toEqual([])
  for (const user of [manager, sara]) expect.soft(await overflowsSideways(user), `${user.name} sideways scroll`).toBe(false)
})

test('G1–G4 changes in the middle of a cycle', async ({ browser }) => {
  const manager = await newAccount(browser, 'Nadia')
  const id = await createKameti(manager, { name: 'Office', members: 3 })
  await synced(manager)
  const link = await inviteLink(manager)
  const omar = await newAccount(browser, 'Omar')
  await join(omar, link)
  const hina = await newAccount(browser, 'Hina')
  await join(hina, link)
  await expect(manager.page.getByText(/^All \d+ joined$/)).toBeVisible()
  await start(manager, id)
  await synced(manager)

  // G1: new amount
  await manager.page.goto(`/kameti/${id}/edit`)
  await manager.page.getByRole('radio', { name: '20,000' }).click()
  await manager.page.getByRole('button', { name: 'Save' }).click()
  await synced(manager)
  await omar.page.goto(`/kameti/${id}/contributor`)
  await expect.soft(omar.page.getByRole('region', { name: 'Your payment' }), 'G1 the running turn keeps the old amount').toContainText('10,000')

  // G2: rename
  await manager.page.goto(`/kameti/${id}/edit`)
  await manager.page.getByLabel('Name').fill('Office 2026')
  await manager.page.getByRole('button', { name: 'Save' }).click()
  await expect(omar.page.getByRole('heading', { name: 'Office 2026' }), 'G2 members see the new name live').toBeVisible()

  // G3: remove someone still waiting
  await hina.page.goto(`/kameti/${id}/contributor`)
  await expect(hina.page.getByText('until your turn')).toBeVisible()
  await manager.page.goto(`/kameti/${id}/members`)
  await removeMember(manager, 'Hina')
  await synced(manager)
  await expect.soft(hina.page.getByText('You don’t have a seat here'), 'G3 the removed person loses the open screen').toBeVisible()
  await hina.page.goto('/dashboard')
  await expect.soft(hina.page.getByText('Your circle starts here'), 'G3 and it leaves their Home').toBeVisible()
  await omar.page.goto(`/kameti/${id}/turns`)
  await expect.soft(omar.page.getByRole('listitem'), 'G3 others see 2 turns').toHaveCount(2)
  await hina.page.goto(link)
  await expect.soft(hina.page.getByText('This invite doesn’t work any more'), 'G4 their old link is dead').toBeVisible()
  for (const user of [manager, omar, hina]) expect.soft(user.problems, `${user.name} console`).toEqual([])
})

/** Makes a Kameti older on the server: real time moves the phones and the server together, a faked phone clock only one of them. */
async function age(user: User, id: string, days: number) {
  const document = `http://127.0.0.1:8080/v1/projects/demo-misaq/databases/(default)/documents/kametis/${id}`
  const headers = { Authorization: 'Bearer owner' }
  const stored = (await (await user.page.request.get(document, { headers })).json()) as { fields: { firstTurnDate: { timestampValue: string } } }
  const earlier = new Date(Date.parse(stored.fields.firstTurnDate.timestampValue) - days * 86_400_000).toISOString()
  const response = await user.page.request.patch(`${document}?updateMask.fieldPaths=firstTurnDate`, { headers, data: { fields: { firstTurnDate: { timestampValue: earlier } } } })
  expect(response.ok()).toBe(true)
}

test('H1–H4 months pass: next turn, finish, archive, renew', async ({ browser }) => {
  const manager = await newAccount(browser, 'Tariq')
  const id = await createKameti(manager, { name: 'Weekly Circle', members: 2, weekly: true })
  await synced(manager)
  const link = await inviteLink(manager)
  const zain = await newAccount(browser, 'Zain')
  await join(zain, link)
  await expect(manager.page.getByText(/^All \d+ joined$/)).toBeVisible()
  await start(manager, id)
  await synced(manager)

  await age(manager, id, 8)
  await manager.page.goto(`/kameti/${id}/payments`)
  await expect(manager.page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(manager.page.getByText('0 of 2 paid'), 'H1 a new turn opens with nobody paid').toBeVisible()
  await synced(manager)
  await manager.page.goto(`/kameti/${id}/history`)
  await expect(manager.page.locator('details')).toHaveCount(2)

  await age(manager, id, 22)
  await manager.page.goto('/dashboard')
  await expect(manager.page.getByRole('button', { name: /archive/i }), 'H2 finished goes to Archive').toBeVisible()
  await synced(manager)
  await manager.page.getByRole('button', { name: /archive/i }).click()
  await expect(manager.page.getByText('Weekly Circle')).toBeVisible()
  await zain.page.goto('/archive')
  await expect(zain.page.getByText('Weekly Circle'), 'H3 member sees it archived').toBeVisible()

  // H4: renew with the same people
  await manager.page.getByRole('link', { name: 'Start Weekly Circle again' }).click()
  await expect(manager.page.getByLabel('Name')).toHaveValue('Weekly Circle')
  await manager.page.getByRole('button', { name: 'Next' }).click()
  await manager.page.getByRole('button', { name: 'Next' }).click()
  await manager.page.getByRole('button', { name: 'Create' }).click()
  await expect(manager.page.getByText(/^All \d+ joined$/)).toBeVisible()
  await synced(manager)
  await zain.page.goto('/dashboard')
  await expect(zain.page.getByRole('link', { name: /Weekly Circle/ }), 'H4 Zain is in the new one without a link').toContainText('Starts soon')
  for (const user of [manager, zain]) expect.soft(user.problems, `${user.name} console`).toEqual([])
})

test('a person joins by typing the short code read out to them', async ({ browser }) => {
  const manager = await newAccount(browser, 'Nadia')
  await createKameti(manager, { name: 'Code Circle', members: 3 })
  await synced(manager)
  await manager.page.getByRole('link', { name: /^Invite \d+$/ }).click()
  const code = await manager.page.getByTestId('invite-code').innerText()
  expect(code).toMatch(/^\w{4}-\w{4}$/)

  const member = await newAccount(browser, 'Waqar')
  await member.page.goto('/join')
  await member.page.getByRole('link', { name: 'Code' }).click()
  // Typed in small letters with a space, as someone hearing it over the phone might.
  await member.page.getByLabel('Invite code').fill(code.toLowerCase().replace('-', ' '))
  await member.page.getByRole('button', { name: 'Continue' }).click()
  await member.page.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(member.page).toHaveURL(/\/contributor$/)
})

test('an older account joins, and another member can then see their number', async ({ browser }) => {
  const manager = await newAccount(browser, 'Nadia')
  await createKameti(manager, { name: 'Old Friends', members: 3 })
  await synced(manager)
  const link = await inviteLink(manager)
  const first = await newAccount(browser, 'Asad')
  await join(first, link)

  const older = await newAccount(browser, 'Zara')
  // Accounts made before the sign-up screen asked have no sharing setting.
  await older.page.evaluate(
    () =>
      new Promise<void>((done, fail) => {
        const open = indexedDB.open('misaq')
        open.onerror = () => fail(open.error)
        open.onsuccess = () => {
          const change = open.result.transaction('users', 'readwrite')
          change.objectStore('users').openCursor().onsuccess = (event) => {
            const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result
            if (!cursor) return
            const profile = cursor.value as { phoneShared?: boolean }
            delete profile.phoneShared
            cursor.update(profile)
            cursor.continue()
          }
          change.oncomplete = () => done()
          change.onerror = () => fail(change.error)
        }
      }),
  )
  await join(older, link)
  await first.page.getByRole('button', { name: 'Zara' }).click()
  await expect(first.page.getByRole('link', { name: 'Call Zara' })).toBeVisible()
})

test('a member changes picture, and the organiser sees it in the circle', async ({ browser }) => {
  const manager = await newAccount(browser, 'Hira')
  const id = await createKameti(manager, { name: 'Pictures', members: 3 })
  await synced(manager)
  const member = await newAccount(browser, 'Waqas')
  await join(member, await inviteLink(manager))

  await member.page.goto('/profile')
  await member.page.getByRole('button', { name: 'Change picture' }).click()
  await member.page.getByRole('button', { name: 'Picture 12' }).click()
  await member.page.getByRole('button', { name: 'Save picture' }).click()
  await expect(member.page.getByLabel('Name')).toBeVisible()
  await synced(member)

  await manager.page.goto(`/kameti/${id}/members`)
  await expect(manager.page.getByRole('button', { name: 'Waqas' }).locator('img')).toHaveAttribute('src', /Avatar\/Tariq/)
})
