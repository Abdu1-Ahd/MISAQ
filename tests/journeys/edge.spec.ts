// Things real people do that nobody designs for: no signal, two phones, double taps, old links, the Back button.
import { expect, test, type Browser } from '@playwright/test'
import { createKameti, inviteLink, join, newAccount, onboard, payer, phone, phones, removeMember, signIn, start, synced, watch, type User } from './user'

test.afterEach(({}, info) => {
  for (const user of phones.splice(0)) for (const problem of new Set(user.problems)) console.log(`[${info.title.split(' ')[0]} ${user.name}] ${problem}`)
})

/** A started Kameti: a Manager and one member, on two phones. */
async function running(browser: Browser, names: [string, string], options: Parameters<Browser['newContext']>[0] = {}) {
  const manager = await newAccount(browser, names[0], '/dashboard', options)
  const id = await createKameti(manager, { name: `${names[0]} Circle`, members: 2 })
  await synced(manager)
  const link = await inviteLink(manager)
  const member = await newAccount(browser, names[1])
  await join(member, link)
  await expect(manager.page.getByText(/^All \d+ joined$/)).toBeVisible()
  await start(manager, id)
  await synced(manager)
  return { manager, member, id, link }
}

/** The same account on another phone. */
async function secondPhone(browser: Browser, first: User, options: Parameters<Browser['newContext']>[0] = {}) {
  const other = await phone(browser, first.name, options)
  other.email = first.email
  await other.page.goto('/dashboard')
  await signIn(other)
  return other
}

/** Signing out ends with a fresh page, so wait for that before going on. */
async function signOut(user: User, confirm = false) {
  const fresh = user.page.waitForEvent('load')
  await user.page.getByRole('button', { name: 'Sign out' }).click()
  if (confirm) await user.page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click()
  await fresh
  await expect(user.page).toHaveURL(/\/sign-in$/)
}

const paidCount = (user: User, id: string) => user.page.goto(`/kameti/${id}/payments?view=list`)

/** Moves inside the already open app, as tapping a link does: no page load. */
const tapTo = (user: User, path: string) =>
  user.page.evaluate((to) => {
    history.pushState({}, '', to)
    dispatchEvent(new PopStateEvent('popstate'))
  }, path)

test.describe('I — no signal', () => {
  test('I0 with no signal the app reopens, from the icon and on the page I was on', async ({ browser }) => {
    const user = await newAccount(browser, 'Amna', '/dashboard', { serviceWorkers: 'allow' })
    await user.page.evaluate(() => navigator.serviceWorker.ready)
    await user.page.reload()
    await user.context.setOffline(true)
    await user.page.goto('/')
    await expect(user.page.getByText('Your circle starts here'), 'I0 from the home screen icon').toBeVisible()
    await tapTo(user, '/profile')
    const reopened = await user.page.reload().then(
      () => true,
      () => false,
    )
    expect(reopened, 'I0 pulling to refresh on another page').toBe(true)
  })

  test('I1 payments marked offline survive closing the app and arrive later', async ({ browser }) => {
    const { manager, member, id } = await running(browser, ['Asad', 'Mina'], { serviceWorkers: 'allow' })
    await manager.page.goto('/dashboard')
    await manager.page.evaluate(() => navigator.serviceWorker.ready)
    await manager.page.reload()
    await manager.context.setOffline(true)
    await manager.page.goto('/')
    await expect(manager.page.getByRole('link', { name: /Asad Circle/ })).toBeVisible()
    await tapTo(manager, `/kameti/${id}/payments?view=list`)
    await expect(manager.page.getByText('Offline. Changes are saved')).toBeVisible()
    await payer(manager, 'Mina', 'pending').click()
    await expect(payer(manager, 'Mina', 'paid')).toBeVisible()
    await manager.page.goto('/')
    await tapTo(manager, `/kameti/${id}/payments?view=list`)
    await expect(payer(manager, 'Mina', 'paid'), 'I1 still Paid after reopening offline').toBeVisible()
    await manager.context.setOffline(false)
    await synced(manager)
    await member.page.goto(`/kameti/${id}/contributor`)
    await expect(member.page.getByRole('region', { name: 'Your payment' })).toContainText('Paid')
  })

  test('I2 a Kameti created offline is sent once the signal returns', async ({ browser }) => {
    const manager = await newAccount(browser, 'Rida', '/dashboard', { serviceWorkers: 'allow' })
    await manager.page.evaluate(() => navigator.serviceWorker.ready)
    await manager.page.reload()
    await manager.page.getByRole('link', { name: /^Add a Kameti/ }).click()
    await expect(manager.page.getByLabel('Name')).toBeVisible()
    await manager.context.setOffline(true)
    await manager.page.getByLabel('Name').fill('Made Offline')
    await manager.page.getByRole('button', { name: 'Next' }).click()
    await manager.page.getByRole('button', { name: 'Next' }).click()
    await manager.page.getByRole('button', { name: 'Create' }).click()
    await expect(manager.page, 'I2 create works with no signal').toHaveURL(/\/members$/)
    await manager.page.getByRole('link', { name: /^Invite \d+$/ }).click()
    await expect.soft(manager.page.getByText('Could not get the link'), 'I2 invite explains it needs a connection').toBeVisible()
    await manager.page.getByRole('link', { name: 'Back' }).click()
    await manager.context.setOffline(false)
    await synced(manager)
    await manager.page.getByRole('link', { name: /^Invite \d+$/ }).click()
    await expect(manager.page.getByRole('img', { name: /^QR code for/ }), 'I2 invite works afterwards').toBeVisible()
  })

  test('I3 joining with no signal says so and works on retry', async ({ browser }) => {
    const manager = await newAccount(browser, 'Kamal')
    await createKameti(manager, { members: 3 })
    await synced(manager)
    const link = await inviteLink(manager)
    const member = await newAccount(browser, 'Lubna')
    await member.page.goto(link)
    await expect(member.page.getByRole('button', { name: 'Join', exact: true })).toBeVisible()
    await member.context.setOffline(true)
    await member.page.getByRole('button', { name: 'Join', exact: true }).click()
    await expect.soft(member.page.getByRole('alert').filter({ hasText: /internet/i }), 'I3 clear offline message').toBeVisible({ timeout: 30_000 })
    await member.context.setOffline(false)
    await member.page.getByRole('button', { name: 'Join', exact: true }).click()
    await expect(member.page).toHaveURL(/\/contributor$/)
  })
})

test.describe('J — two phones', () => {
  test('J1 a new phone shows my Kameti, never a false "No access" or empty Home', async ({ browser }) => {
    const { manager, id } = await running(browser, ['Saad', 'Tuba'])
    const other = await phone(browser, manager.name)
    other.email = manager.email
    // Record anything alarming that flashes up while the data is still arriving.
    await other.context.addInitScript(() => {
      new MutationObserver(() => {
        const text = document.body?.innerText ?? ''
        for (const phrase of ['You don’t have a seat here', 'Your circle starts here', 'Your details']) if (text.includes(phrase)) sessionStorage.setItem(`saw ${phrase}`, '1')
      }).observe(document, { subtree: true, childList: true, characterData: true })
    })
    await other.page.goto(`/kameti/${id}/manager`)
    await signIn(other)
    await expect(other.page.getByRole('link', { name: /^(All \d+|Payments)$/ })).toBeVisible()
    const saw = await other.page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('saw ')))
    expect(saw, 'J1 messages that flashed while loading').toEqual([])
  })

  test('J2 the same Manager marks payments on both phones', async ({ browser }) => {
    const { manager, member, id } = await running(browser, ['Waqar', 'Yusra'])
    const tablet = await secondPhone(browser, manager)
    await expect(tablet.page.getByRole('link', { name: /Waqar Circle/ })).toBeVisible()
    await paidCount(manager, id)
    await paidCount(tablet, id)
    await payer(manager, 'Yusra', 'pending').click()
    await expect(payer(tablet, 'Yusra', 'paid'), 'J2 the other phone updates live').toBeVisible()
    await payer(tablet, 'Yusra', 'paid').click()
    await expect(payer(manager, 'Yusra', 'pending')).toBeVisible()
    await member.page.goto(`/kameti/${id}/contributor`)
    await expect(member.page.getByRole('region', { name: 'Your payment' })).toContainText('Pay Rs')
  })

  test('J3 deleted on one phone while open on others', async ({ browser }) => {
    const manager = await newAccount(browser, 'Danish')
    const id = await createKameti(manager, { name: 'To Delete', members: 3 })
    await synced(manager)
    const link = await inviteLink(manager)
    const member = await newAccount(browser, 'Eman')
    await join(member, link)
    const looking = await newAccount(browser, 'Faiz')
    await looking.page.goto(link)
    await expect(looking.page.getByRole('button', { name: 'Join', exact: true })).toBeVisible()
    await manager.page.goto(`/kameti/${id}/members`)
    await manager.page.getByRole('button', { name: 'Delete Kameti' }).click()
    await manager.page.getByRole('button', { name: 'Delete', exact: true }).click()
    await synced(manager)
    await expect.soft(member.page.getByText('You don’t have a seat here'), 'J3 the member screen closes').toBeVisible()
    await looking.page.getByRole('button', { name: 'Join', exact: true }).click()
    await expect.soft(looking.page.getByRole('alert'), 'J3 joining a deleted Kameti is refused with a reason').toBeVisible()
    await expect.soft(looking.page).not.toHaveURL(/\/contributor$/)
  })

  test('J4 two people tap Join for the last place', async ({ browser }) => {
    const manager = await newAccount(browser, 'Ghazi')
    await createKameti(manager, { members: 2 })
    await synced(manager)
    const link = await inviteLink(manager)
    const pair = [await newAccount(browser, 'Hira'), await newAccount(browser, 'Isa')]
    for (const user of pair) {
      await user.page.goto(link)
      await expect(user.page.getByRole('button', { name: 'Join', exact: true })).toBeVisible()
    }
    await Promise.all(pair.map((user) => user.page.getByRole('button', { name: 'Join', exact: true }).click()))
    await expect.poll(() => pair.filter((user) => user.page.url().endsWith('/contributor')).length).toBe(1)
    const loser = pair.find((user) => !user.page.url().endsWith('/contributor'))!
    await expect(loser.page.getByRole('heading', { name: 'Every seat is taken' })).toBeVisible()
  })

  test('J5 an edit from a phone that is behind does not undo a newer one', async ({ browser }) => {
    const { manager, id } = await running(browser, ['Zubair', 'Anum'])
    const tablet = await secondPhone(browser, manager, { serviceWorkers: 'allow' })
    await tablet.page.evaluate(() => navigator.serviceWorker.ready)
    await tablet.page.reload()
    await expect(tablet.page.getByRole('link', { name: /Zubair Circle/ })).toBeVisible()
    await tapTo(tablet, `/kameti/${id}/edit`)
    await expect(tablet.page.getByLabel('Name')).toHaveValue('Zubair Circle')
    await tablet.context.setOffline(true)

    await manager.page.goto(`/kameti/${id}/edit`)
    await manager.page.getByRole('radio', { name: '20,000' }).click()
    await manager.page.getByRole('button', { name: 'Save' }).click()
    await synced(manager)

    await tablet.page.getByLabel('Name').fill('New Name')
    await tablet.page.getByRole('button', { name: 'Save' }).click()
    await expect(tablet.page).not.toHaveURL(/\/edit$/)
    await tablet.context.setOffline(false)
    await synced(tablet)

    for (const user of [manager, tablet]) {
      await user.page.goto(`/kameti/${id}/edit`)
      await expect(user.page.getByLabel('Name'), 'J5 the late rename arrives').toHaveValue('New Name')
      await expect(user.page.getByRole('radio', { name: '20,000' }), 'J5 the newer amount stays').toBeChecked()
    }
  })
})

test.describe('K — misuse and loopholes', () => {
  test('K1 double taps create one Kameti', async ({ browser }) => {
    const manager = await newAccount(browser, 'Javed')
    await manager.page.goto('/kameti/create')
    await manager.page.getByLabel('Name').fill('Once Only')
    await manager.page.getByRole('button', { name: 'Next' }).click()
    await manager.page.getByRole('button', { name: 'Next' }).click()
    await manager.page.getByRole('button', { name: 'Create' }).dblclick()
    await expect(manager.page).toHaveURL(/\/members$/)
    await manager.page.goto('/dashboard')
    await expect(manager.page.getByRole('link', { name: /Once Only/ })).toHaveCount(1)
  })

  test('K2 the Back button after Create and after Start', async ({ browser }) => {
    const { manager, id } = await running(browser, ['Komal', 'Luqman'])
    await manager.page.goBack()
    await expect.soft(manager.page.getByRole('button', { name: 'Start', exact: true }), 'K2 no second Start on offer').toHaveCount(0)
    await manager.page.goto(`/kameti/${id}/start`)
    await expect.soft(manager.page.getByRole('combobox', { name: 'Position of Luqman' }), 'K2 a started Kameti cannot show the turn-order editor').toHaveCount(0)
  })

  test('K3 a member typing Manager addresses gets nowhere', async ({ browser }) => {
    const { member, id } = await running(browser, ['Maha', 'Noman'])
    for (const path of ['manager', 'payments', 'edit', 'start']) {
      await member.page.goto(`/kameti/${id}/${path}`)
      await expect.soft(member.page.getByText('You don’t have a seat here'), `K3 /${path}`).toBeVisible()
    }
    // Members read the history, with no way from it into payments.
    await member.page.goto(`/kameti/${id}/history`)
    await expect(member.page.getByRole('heading', { name: 'History' })).toBeVisible()
    await expect.soft(member.page.getByRole('link', { name: /Open$/ })).toHaveCount(0)
    await member.page.goto(`/kameti/${id}/members`)
    await expect(member.page.getByRole('listitem')).toHaveCount(2)
    await expect.soft(member.page.getByRole('button', { name: /^Remove/ })).toHaveCount(0)
  })

  test('K4 a replaced link stops working, the new one works', async ({ browser }) => {
    const manager = await newAccount(browser, 'Owais')
    await createKameti(manager, { members: 3 })
    await synced(manager)
    const old = await inviteLink(manager)
    await manager.page.getByRole('link', { name: /^Invite \d+$/ }).click()
    await manager.page.getByRole('button', { name: 'New link' }).click()
    await expect(manager.page.getByText('New link made')).toBeVisible()
    const fresh = new URL((await manager.page.getByRole('img', { name: /^QR code for/ }).getAttribute('alt'))!.replace('QR code for ', '')).pathname
    const member = await newAccount(browser, 'Parveen')
    await member.page.goto(old)
    await expect(member.page.getByRole('heading', { name: 'This invite doesn’t work any more' })).toBeVisible()
    await join(member, fresh)
  })

  test('K5 sign out, then someone else uses the same phone', async ({ browser }) => {
    const { manager } = await running(browser, ['Qasim', 'Rabia'])
    await manager.page.goto('/profile')
    await signOut(manager)
    await expect.soft(manager.page.getByRole('button', { name: 'Continue with Google' }), 'K5 a normal welcome, not "session expired"').toBeVisible()
    manager.email = `other-${Date.now()}@example.com`
    manager.name = 'Sibling'
    await signIn(manager)
    await onboard(manager)
    expect.soft(new URL(manager.page.url()).pathname, 'K5 the next person starts on Home, not on my last page').toBe('/dashboard')
    await manager.page.goto('/dashboard')
    await expect(manager.page.getByText('Your circle starts here')).toBeVisible()
    await expect(manager.page.getByText('Qasim Circle')).toHaveCount(0)
  })

  test('K6 a phone clock that was ahead and got corrected still sends changes', async ({ browser }) => {
    const { manager, id } = await running(browser, ['Sana', 'Taha'])
    await manager.page.clock.install({ time: new Date(Date.now() + 2 * 86_400_000) })
    await paidCount(manager, id)
    await expect(payer(manager, 'Taha', 'pending')).toBeVisible()
    await manager.context.setOffline(true)
    await payer(manager, 'Taha', 'pending').click()
    // Wait until it is saved, so it is stamped with the wrong time before the clock is corrected.
    await expect(payer(manager, 'Taha', 'paid')).toBeVisible()
    await manager.page.clock.setSystemTime(new Date())
    await manager.context.setOffline(false)
    await synced(manager)
  })

  test('K7 the member who is also removed in Processing can be invited again', async ({ browser }) => {
    const manager = await newAccount(browser, 'Umair')
    const id = await createKameti(manager, { members: 3 })
    await synced(manager)
    const link = await inviteLink(manager)
    const member = await newAccount(browser, 'Vania')
    await join(member, link)
    await removeMember(manager, 'Vania')
    await synced(manager)
    await manager.page.goto(`/kameti/${id}/members`)
    const again = await inviteLink(manager)
    await join(member, again)
    await expect(manager.page.getByText('2/3')).toBeVisible()
  })

  test('K8 two taps in two tabs of the same phone do not break sync', async ({ browser }) => {
    const { manager, id } = await running(browser, ['Wasiq', 'Yumna'])
    const tab = await manager.context.newPage()
    watch(manager, tab)
    await paidCount(manager, id)
    await tab.goto(`/kameti/${id}/payments?view=list`)
    await payer(manager, 'Yumna', 'pending').click()
    await expect(tab.getByRole('button', { name: /^Yumna, paid/ })).toBeVisible()
    await tab.getByRole('button', { name: /^Yumna, paid/ }).click()
    await expect(payer(manager, 'Yumna', 'pending')).toBeVisible()
    await synced(manager)
    await expect(manager.page.getByText(/not synced/i)).toHaveCount(0)
  })

  test('K9 a Manager who is not a member', async ({ browser }) => {
    const manager = await newAccount(browser, 'Zara')
    const id = await createKameti(manager, { name: 'Run Only', members: 2, isMember: false })
    await synced(manager)
    const link = await inviteLink(manager)
    const first = await newAccount(browser, 'Adnan')
    await first.page.goto(link)
    await expect.soft(first.page.getByText('Zara invited you.'), 'K9 invite says who runs it').toBeVisible()
    await join(first, link)
    const second = await newAccount(browser, 'Bushra')
    await join(second, link)
    await expect(manager.page.getByText(/^All \d+ joined$/)).toBeVisible()
    await start(manager, id)
    await synced(manager)
    await expect.soft(first.page.getByRole('region', { name: 'Your payment' }), 'K9 member is told whom to pay').toContainText('Zara')
  })

  test('K10 a new name reaches people in Kametis I only joined', async ({ browser }) => {
    const { manager, member, id } = await running(browser, ['Cyrus', 'Dua'])
    await member.page.goto('/profile')
    await member.page.getByLabel('Name').fill('Dua Fatima')
    await member.page.getByRole('button', { name: 'Save' }).click()
    await synced(member)
    await paidCount(manager, id)
    await expect(payer(manager, 'Dua Fatima', 'pending')).toBeVisible()
  })

  test('K11 a change stuck in sending when I sign out does not block the next person', async ({ browser }) => {
    const { manager, id } = await running(browser, ['Ehsan', 'Farah'])
    await paidCount(manager, id)
    await expect(payer(manager, 'Farah', 'pending')).toBeVisible()
    // The phone thinks it is online, but the server cannot be reached: the change is sent and never answered.
    const unreachable = /:8080\//
    await manager.context.route(unreachable, (route) => route.abort())
    await payer(manager, 'Farah', 'pending').click()
    await expect(payer(manager, 'Farah', 'paid')).toBeVisible()
    await tapTo(manager, '/profile')
    await signOut(manager, true)
    await manager.context.unroute(unreachable)

    manager.email = `next-${Date.now()}@example.com`
    manager.name = 'Next Person'
    await signIn(manager)
    await onboard(manager)
    await synced(manager)
  })
})
