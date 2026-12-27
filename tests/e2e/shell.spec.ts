import { expect, test } from '@playwright/test'

// Production-preview smoke suite (plan WP-9): runs against `vite preview` of the
// built PWA in mock mode, exercising the real shell, Dexie seed, and service worker.
// Phone tests use the config's Pixel 7; the desktop block widens to the two-pane layout (≥1024px).

test.describe('MISAQ smoke — phone', () => {
  test('loads Home with seeded local data', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page.getByRole('link', { name: /Gulshan Family/ })).toBeVisible() // repository → liveQuery → UI, zero network
    await expect(page.getByRole('heading', { name: 'Office Kameti' })).toBeVisible()
  })

  test('the list pulls up, the archive opens in it, and a face brings a person forward', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('button', { name: 'Show the whole list' }).click()
    await page.getByRole('button', { name: /^Archive/ }).click()
    await expect(page.getByText('Eid Kameti')).toBeVisible()
    await page.getByRole('button', { name: 'Show the circle' }).click()
    await page.getByRole('button', { name: 'Ali', exact: true }).click()
    await expect(page.getByRole('link', { name: 'Call Ali' })).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('heading', { level: 2, name: 'Usman' })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'I manage' })).toBeVisible()
  })

  test('every flow has a way back', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('link', { name: 'Join', exact: true }).click()
    await expect(page).toHaveURL(/\/join$/)
    await page.getByRole('link', { name: 'Back' }).click()
    await expect(page).toHaveURL(/\/dashboard$/)

    await page.getByRole('link', { name: 'New', exact: true }).click()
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

  test('a late payment can be recorded from History', async ({ page }) => {
    await page.goto('/kameti/mock-gulshan-family/history')
    await page.locator('summary').last().click()
    await page.getByRole('link', { name: /paid\. Open$/ }).click()
    await expect(page).toHaveURL(/\/payments\?turn=0$/)
    await expect(page.getByText(/^Earlier turn:/)).toBeVisible()
    await page.getByRole('link', { name: 'Back' }).click()
    await expect(page).toHaveURL(/\/history$/)
  })

  test('the Manager sets the turn order before starting', async ({ page }) => {
    await page.goto('/kameti/mock-bahria-savings/start')
    const turns = page.getByRole('listitem')
    const position = turns.last().getByRole('combobox', { name: /^Position of / })
    const last = (await position.getAttribute('aria-label'))!.replace('Position of ', '')
    await position.selectOption({ label: '1' })
    await expect(turns.first()).toContainText(last)
    await page.reload()
    await expect(turns.first()).toContainText(last)
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    const confirm = page.getByRole('dialog')
    await expect(confirm).toContainText('20,000')
    await confirm.getByRole('button', { name: /^Start/ }).click()
    await expect(page).toHaveURL(/\/manager$/)
  })

  test('after Start only a member still waiting for their turn can be removed', async ({ page }) => {
    await page.goto('/kameti/mock-gulshan-family/members')
    const rows = page.getByRole('listitem')
    await expect(rows.first()).toBeVisible()
    const before = await rows.count()
    // I run this Kameti, so I cannot be removed.
    await rows.getByRole('button', { name: /^You/ }).click()
    await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(0)
    await page.goto('/kameti/mock-gulshan-family/members')
    await rows.last().getByRole('button').click()
    await page.getByRole('button', { name: /^Remove/ }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click()
    await expect(page).toHaveURL(/\/manager$/)
    await page.goto('/kameti/mock-gulshan-family/members')
    await expect(rows).toHaveCount(before - 1)
  })

  test('a member can see who paid', async ({ page }) => {
    await page.goto('/kameti/mock-office-kameti/contributor')
    await page.getByRole('link', { name: 'All turns' }).click()
    await page.getByRole('link', { name: 'History' }).click()
    await expect(page.getByRole('heading', { name: 'History' })).toBeVisible()
  })

  test('renewing a finished Kameti brings its members', async ({ page }) => {
    await page.goto('/archive')
    await page.getByRole('link', { name: /^Start .* again$/ }).first().click()
    await page.getByRole('button', { name: 'Next' }).click()
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByText(/Members from last time come with you/)).toBeVisible()
    await page.getByRole('button', { name: 'Create' }).click()
    await expect(page).toHaveURL(/\/members$/)
    await expect(page.getByText(/^All \d+ joined$/)).toBeVisible()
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

  test('the offline banner does not cover the app bar when scrolled', async ({ page, context }) => {
    await page.setViewportSize({ width: 320, height: 420 })
    await page.goto('/profile')
    await expect(page.getByRole('banner')).toBeVisible()
    await context.setOffline(true)
    const banner = page.getByText('Offline. Changes are saved and will sync later.')
    await expect(banner).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    const bottom = await banner.boundingBox().then((box) => box!.y + box!.height)
    await expect.poll(async () => (await page.getByRole('banner').boundingBox())!.y).toBeGreaterThanOrEqual(bottom - 1)
  })

  test('the Back button in Create goes back one step and keeps the entries', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('link', { name: 'New', exact: true }).click()
    await page.getByLabel('Name').fill('Back Test')
    await page.getByRole('button', { name: 'Next' }).click()
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'How many members?' })).toBeFocused()
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1, name: 'Each member pays' })).toBeFocused()
    await page.goBack()
    await expect(page.getByLabel('Name')).toHaveValue('Back Test')
    await page.getByRole('button', { name: 'Next' }).click()
    await page.getByRole('button', { name: 'Next' }).click()
    await page.getByRole('button', { name: 'Create' }).click()
    await expect(page).toHaveURL(/\/members$/)
    await page.goBack()
    await expect(page).toHaveURL(/\/dashboard$/)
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

  test('Kameti opens beside its circle, with a way back', async ({ page }) => {
    await page.goto('/dashboard')
    await page.getByRole('link', { name: /Gulshan Family/ }).click()
    await expect(page).toHaveURL(/\/payments$/)
    await expect(page.getByRole('navigation', { name: 'Kameti sections' })).toBeVisible()
    await page.getByRole('link', { name: 'Members', exact: true }).click()
    await expect(page).toHaveURL(/\/members$/)
    await expect(page.getByRole('navigation', { name: 'Your Kametis' }).getByRole('link', { name: 'Gulshan Family' })).toHaveAttribute('aria-current', 'page')
    await page.getByRole('link', { name: 'Back' }).click()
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
    await page.goto('/kameti/create')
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
