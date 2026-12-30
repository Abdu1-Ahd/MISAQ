import { expect, test, type Page } from '@playwright/test'

// What two screens share travels from one to the other (components/circle/morph.ts).

const travelling = (page: Page, key: string) => page.locator(`[data-morph-flight="${key}"]`)

async function atRest(page: Page) {
  await expect(page.locator('[data-overlay]')).toHaveCount(0)
  await expect(page.locator('[data-morph][style*="opacity"]')).toHaveCount(0)
}

test('a name travels from its row to the title, and Back returns it', async ({ page }) => {
  await page.goto('/dashboard')
  await page.getByRole('link', { name: /Bahria Savings/ }).click()
  await expect(travelling(page, 'kameti:mock-bahria-savings').first()).toBeAttached()
  await atRest(page)
  await page.goBack()
  await expect(travelling(page, 'kameti:mock-bahria-savings').first()).toBeAttached()
  await atRest(page)
})

test('a person travels from their row to their own view', async ({ page }) => {
  await page.goto('/kameti/mock-gulshan-family/members')
  await page.getByRole('button', { name: /Ali/ }).click()
  await expect(travelling(page, 'mock-gulshan-family:person:member-ali').first()).toBeAttached()
  await atRest(page)
})

test('a field going and coming in a form fades, and what is under it glides', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 900 })
  await page.goto('/kameti/create')
  await expect(page.getByLabel('Each member pays').or(page.getByRole('radio', { name: /Running/ })).first()).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('radio', { name: /Running/ }).click()
  // Fields that left stay as fading copies; what stayed slides to its new place.
  await expect(page.locator('[data-overlay]').first()).toBeAttached()
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[data-flow] > *')].some((node) => node.getAnimations().some((animation) => animation.playState === 'running')))).toBe(true)
  await atRest(page)
})

test('with reduced motion nothing travels', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/dashboard')
  await page.getByRole('link', { name: /Bahria Savings/ }).click()
  await expect(page.getByRole('link', { name: 'Back' })).toBeVisible()
  await expect(page.locator('[data-overlay]')).toHaveCount(0)
})

test('from a scrolled list, the name leaves from where it is seen and Back returns it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 480 })
  await page.goto('/dashboard')
  const row = page.getByRole('link', { name: /Family Kameti/ })
  await row.scrollIntoViewIfNeeded()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await row.click()
  await expect(travelling(page, 'kameti:mock-family-kameti').first()).toBeAttached()
  await atRest(page)
  await page.goBack()
  await atRest(page)
  await expect(page.getByRole('link', { name: /Family Kameti/ })).toBeVisible()
})

test('an error that is put right fades away', async ({ page }) => {
  await page.goto('/profile')
  const name = page.getByLabel('Name')
  await name.fill('')
  await name.fill('a'.repeat(1))
  await expect(page.getByRole('alert')).toBeVisible()
  await name.fill('Amna Khan')
  await expect(page.locator('p[data-overlay]')).toBeAttached()
  await atRest(page)
})

