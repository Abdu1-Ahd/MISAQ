import { expect, test } from '@playwright/test'

// Production-preview smoke suite (plan WP-9): runs against `vite preview` of the
// built PWA in mock mode, exercising the real shell, Dexie seed, and service worker.
test.describe('MISAQ shell smoke', () => {
  test('loads the dashboard with seeded local data and no starter content', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page.getByText('MISAQ e Amanat')).toBeVisible()
    await expect(page.getByText('Family Committee')).toBeVisible() // repository → liveQuery → UI, zero network
    await expect(page.getByText('Office Committee')).toBeVisible()
    await expect(page.getByText('Vite + React')).toHaveCount(0)
  })

  test('navigates via the bottom nav', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('link', { name: /archive/i }).click()
    await expect(page).toHaveURL(/\/archive$/)
  })

  test('language switch flips direction and persists across reloads', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('button', { name: 'Change language' }).click()
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  })

  test('offline banner appears offline and clears back online', async ({ page, context }) => {
    await page.goto('/dashboard')
    await expect(page.getByText('Family Committee')).toBeVisible()
    const banner = page.getByText('You are offline — saved data is available and changes will sync.')
    await context.setOffline(true)
    await expect(banner).toBeVisible()
    await context.setOffline(false)
    await expect(banner).toHaveCount(0)
  })

  test('serves an installable-quality manifest and service worker', async ({ page }) => {
    const manifest = await page.request.get('/manifest.webmanifest')
    expect(manifest.ok()).toBeTruthy()
    const body = (await manifest.json()) as { name: string; icons: { sizes: string; purpose?: string }[] }
    expect(body.name).toBe('MISAQ e Amanat')
    expect(body.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable')).toBeTruthy()
    expect((await page.request.get('/sw.js')).ok()).toBeTruthy()
  })
})
