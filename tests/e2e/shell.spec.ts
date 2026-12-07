import { expect, test } from '@playwright/test'

// Production-preview smoke suite (plan WP-9): runs against `vite preview` of the
// built PWA in mock mode, exercising the real shell, Dexie seed, and service worker.
// Phone tests use the config's Pixel 7; the desktop block widens to the two-pane layout (≥1024px).

test.describe('MISAQ smoke — phone', () => {
  test('loads Home with seeded local data', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page.getByRole('img', { name: /MISAQ/ })).toBeVisible()
    await expect(page.getByText('Gulshan Family')).toBeVisible() // repository → liveQuery → UI, zero network
    await expect(page.getByText('Office Kameti', { exact: true })).toBeVisible()
  })

  test('switches between Home and Archive', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('link', { name: /archive/i }).click()
    await expect(page).toHaveURL(/\/archive$/)
    await page.getByRole('link', { name: /home/i }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  test('every flow has a way back', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('link', { name: /join kameti/i }).click()
    await expect(page).toHaveURL(/\/join$/)
    await page.getByRole('link', { name: 'Back' }).click()
    await expect(page).toHaveURL(/\/dashboard$/)

    await page.getByRole('link', { name: /add kameti/i }).click()
    await expect(page).toHaveURL(/\/kameti\/create$/)
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page).toHaveURL(/\/dashboard$/)

    await page.goto('/kameti/mock-gulshan-family/payments')
    await page.getByRole('link', { name: 'Back' }).click()
    await expect(page).toHaveURL(/\/manager$/)
  })

  test('a Kameti can be edited and deleted only before it starts', async ({ page }) => {
    await page.goto('/kameti/mock-bahria-savings/members')
    await page.getByRole('link', { name: 'Edit details' }).click()
    await expect(page).toHaveURL(/\/edit$/)
    // Full lobby without the Manager: joining it must add a spot, not overflow the cap.
    const fewer = page.getByRole('button', { name: 'Fewer members' })
    const spots = page.getByRole('group', { name: 'Members' }).getByRole('status')
    for (let i = 0; i < 3; i += 1) await fewer.click()
    await page.getByText('I am a member').click()
    await fewer.click()
    await expect(spots).toHaveText('6')
    await page.getByText('I am a member').click()
    await expect(spots).toHaveText('7')
    await page.getByRole('link', { name: 'Back' }).click()
    await page.getByRole('button', { name: 'Delete Kameti' }).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByText('Bahria Savings', { exact: true })).toHaveCount(0)

    await page.goto('/kameti/mock-gulshan-family/manager')
    await page.getByRole('button', { name: 'More options' }).click()
    await expect(page.getByRole('link', { name: 'Edit details' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Delete Kameti' })).toHaveCount(0)
  })

  test('marking a payment can be undone', async ({ page }) => {
    await page.goto('/kameti/mock-gulshan-family/payments')
    const hamza = page.getByRole('button', { name: /^Hamza, pending/ })
    await hamza.click()
    await expect(page.getByRole('button', { name: /^Hamza, paid/ })).toBeVisible()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByRole('button', { name: /^Hamza, pending/ })).toBeVisible()
  })

  test('offline banner appears offline and clears back online', async ({ page, context }) => {
    await page.goto('/dashboard')
    await expect(page.getByText('Gulshan Family')).toBeVisible()
    const banner = page.getByText('Offline. Changes are saved and will sync later.')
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

test.describe('MISAQ smoke — desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false })

  test('Kameti opens beside the list and the pane can be closed', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('link', { name: /Gulshan Family/ }).click()
    await expect(page).toHaveURL(/\/payments$/)
    await expect(page.getByRole('navigation', { name: 'Kameti sections' })).toBeVisible()
    await page.getByRole('link', { name: 'Close' }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  test('Join and Create have a way back', async ({ page }) => {
    await page.goto('/join')
    await page.getByRole('link', { name: 'Back' }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
    await page.goto('/kameti/create')
    await page.getByRole('link', { name: 'Back' }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  test('profile panel opens and closes', async ({ page }) => {
    await page.goto('/dashboard')
    const panel = page.getByRole('dialog', { name: 'Profile' })
    await page.getByRole('button', { name: 'Profile' }).click()
    await expect(panel).toBeVisible()
    await page.getByRole('button', { name: 'Close profile' }).click()
    await expect(panel).toBeHidden()
    await page.getByRole('button', { name: 'Profile' }).click()
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
  })
})
