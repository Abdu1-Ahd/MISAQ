// A person with their own phone: separate storage, sign-in and network, plus a log of everything that went wrong.
import { devices, expect, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test'

const BASE = 'http://127.0.0.1:5190'
let counter = 0
/** Every phone opened, so a spec can report what went wrong on each. */
export const phones: User[] = []

export interface User {
  name: string
  email: string
  page: Page
  context: BrowserContext
  /** Console errors, crashes and app warnings seen on this phone. */
  problems: string[]
}

export async function phone(browser: Browser, name: string, options: Parameters<Browser['newContext']>[0] = {}): Promise<User> {
  const context = await browser.newContext({ ...devices['Pixel 7'], baseURL: BASE, serviceWorkers: 'block', ...options })
  // Safety net: nothing leaves this machine. Routing would bypass the service worker, so offline journeys rely on the
  // browser-level host rule in the config alone.
  if (options.serviceWorkers !== 'allow') await context.route('**/*', (route) => (/^(https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/.test(route.request().url()) ? route.continue() : route.abort()))
  counter += 1
  const user: User = { name, email: `${name.toLowerCase().replace(/\W+/g, '')}-${Date.now()}-${counter}@example.com`, context, page: await context.newPage(), problems: [] }
  watch(user, user.page)
  phones.push(user)
  return user
}

export function watch(user: User, page: Page) {
  page.on('pageerror', (error) => user.problems.push(`CRASH ${error.message}`))
  page.on('console', async (message) => {
    let text = message.text()
    // For a rejected server document, say which field was wrong.
    if (text.startsWith('Skipping invalid document')) {
      const reason = await message.args()[1]?.evaluate((error) => (error as Error).message).catch(() => '')
      text = `${text.split('\n')[0]} ${reason?.replace(/\s+/g, ' ')}`
    }
    // The emulator banner and aborted outside requests are expected here.
    if ((message.type() === 'error' || message.type() === 'warning') && !/emulator|ERR_FAILED|ERR_INTERNET_DISCONNECTED|Service Worker registration blocked/i.test(text)) user.problems.push(`${message.type()}: ${text.slice(0, 300)}`)
  })
}

/** Signs in through the auth emulator (stands in for the Google popup). */
export async function signIn(user: User) {
  await user.page.waitForFunction(() => '__emulatorSignIn' in window)
  await user.page.evaluate(([email, name]) => (window as unknown as { __emulatorSignIn: (e: string, n: string) => Promise<unknown> }).__emulatorSignIn(email!, name!), [user.email, user.name])
}

export async function onboard(user: User, mobile = '03001234567') {
  await user.page.getByLabel('Your name').fill(user.name)
  await user.page.getByLabel('Mobile number').fill(mobile)
  await user.page.getByRole('button', { name: 'Continue' }).click()
  await user.page.getByRole('button', { name: 'Skip for now' }).click()
  await expect(user.page).not.toHaveURL(/\/sign-(up|in)/)
}

export async function newAccount(browser: Browser, name: string, path = '/dashboard', options: Parameters<Browser['newContext']>[0] = {}) {
  const user = await phone(browser, name, options)
  await user.page.goto(path)
  await signIn(user)
  await onboard(user)
  return user
}

/** Create a Kameti through the three screens. Returns its id. */
export async function createKameti(user: User, { name = 'Family Kameti', members = 3, weekly = false, isMember = true } = {}) {
  const { page } = user
  await page.goto('/kameti/create')
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  const spots = page.getByRole('group', { name: 'Members' }).getByRole('status')
  if (!isMember) await page.getByText('I am a member').click()
  for (let value = Number(await spots.innerText()); value > members; value -= 1) await page.getByRole('button', { name: 'Fewer members' }).click()
  if (weekly) await page.getByRole('radio', { name: 'Weekly' }).click()
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page).toHaveURL(/\/members$/)
  return page.url().split('/').at(-2)!
}

/** Add a Kameti that is already running: three people, weekly. Returns its id. */
export async function createRunning(user: User, name: string, firstTurn: string) {
  const { page } = user
  await page.goto('/kameti/create')
  await page.getByRole('radio', { name: /Running/ }).click()
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Next' }).click()
  const spots = page.getByRole('group', { name: 'Members' }).getByRole('status')
  for (let value = Number(await spots.innerText()); value > 3; value -= 1) await page.getByRole('button', { name: 'Fewer members' }).click()
  await page.getByLabel('Total pot').fill('30000')
  await page.getByRole('radio', { name: 'Weekly' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByLabel('First turn date').fill(firstTurn)
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page).toHaveURL(/\/members$/)
  return page.url().split('/').at(-2)!
}

/** Opens a person from the Members screen and removes them, answering the question. */
export async function removeMember(user: User, name: string) {
  await user.page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await user.page.getByRole('button', { name: `Remove ${name}` }).click()
  await user.page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click()
}

/** Opens the Invite screen and reads the link a friend would receive (as a path on this server). */
export async function inviteLink(user: User) {
  await user.page.getByRole('link', { name: /^Invite \d+$/ }).click()
  const qr = user.page.getByRole('img', { name: /^QR code for/ })
  const link = (await qr.getAttribute('alt'))!.replace('QR code for ', '')
  await user.page.getByRole('link', { name: 'Back' }).click()
  return new URL(link).pathname
}

export async function join(user: User, link: string) {
  await user.page.goto(link)
  await user.page.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(user.page).toHaveURL(/\/contributor$/)
}

export async function start(manager: User, id: string) {
  await manager.page.goto(`/kameti/${id}/start`)
  await manager.page.getByRole('button', { name: 'Start', exact: true }).click()
  await manager.page.getByRole('dialog').getByRole('button', { name: /^Start/ }).click()
  await expect(manager.page).toHaveURL(/\/(manager|payments)$/)
}

/** The "pending/paid" row or circle for a person on the payments screen. */
export const payer = (user: User, name: string, status: 'paid' | 'pending'): Locator => user.page.getByRole('button', { name: new RegExp(`^${name}, ${status}`) })

export async function synced(user: User) {
  await expect.poll(() => user.page.evaluate(() => new Promise<string[]>((resolve) => {
    const open = indexedDB.open('misaq')
    open.onsuccess = () => {
      const all = open.result.transaction('syncOperations').objectStore('syncOperations').getAll()
      all.onsuccess = () => {
        resolve((all.result as { status: string; type: string; error?: string }[]).filter((op) => op.status !== 'synced').map((op) => `${op.type} ${op.status}: ${op.error ?? ''}`))
        open.result.close()
      }
    }
  })), { message: `${user.name}: changes still unsent` }).toEqual([])
}

export const overflowsSideways = (user: User) => user.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
