import { expect, test, type Page } from '@playwright/test'

// The circle's motion (Figma "6. Motion"), in a real browser.

const flying = (page: Page) => page.locator('[data-flight]')

async function home(page: Page) {
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Office Kameti' })).toBeVisible()
}

test('a tapped face travels to the seat, and two quick taps end on the right person', async ({ page }) => {
  await home(page)
  await page.getByRole('button', { name: 'Ali', exact: true }).click()
  await expect(flying(page).first()).toBeAttached()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('heading', { level: 2, name: 'Usman' })).toBeVisible()
  await expect(flying(page)).toHaveCount(0)
  await expect(page.locator('[data-face][style*="hidden"]')).toHaveCount(0)
})

test('"+N" unrolls into the list, and Back curls it up again', async ({ page }) => {
  await home(page)
  await page.getByRole('button', { name: /more people/ }).click()
  await expect(page).toHaveURL(/turns$/)
  await expect(flying(page).first()).toBeAttached()
  await expect(flying(page)).toHaveCount(0)
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(flying(page).first()).toBeAttached()
  await expect(flying(page)).toHaveCount(0)
})

test('the phone\'s Back moves faces too', async ({ page }) => {
  await home(page)
  await page.getByRole('button', { name: /more people/ }).click()
  await expect(page.getByText('All turns')).toBeVisible()
  await expect(flying(page)).toHaveCount(0)
  await page.goBack()
  await expect(flying(page).first()).toBeAttached()
  await expect(flying(page)).toHaveCount(0)
  await expect(page.locator('[data-face][style*="hidden"]')).toHaveCount(0)
})

test('reduced motion moves nothing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await home(page)
  await page.getByRole('button', { name: 'Ali', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Call Ali' })).toBeVisible()
  await expect(flying(page)).toHaveCount(0)
})

test('the seats turn between the steps of Add a Kameti', async ({ page }) => {
  await page.goto('/kameti/create')
  await page.getByLabel(/name/i).first().fill('Family')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('radio').first().click()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText(/How many members/)).toBeVisible()
  await expect(flying(page).first()).toBeAttached()
  await expect(flying(page)).toHaveCount(0)
})
