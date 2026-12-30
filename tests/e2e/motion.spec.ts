import { expect, test, type Locator, type Page } from '@playwright/test'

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

test('a Kameti opened from Home, and Back, draw at once with no loading screen', async ({ page }) => {
  await home(page)
  await page.evaluate(() => {
    const seen = window as { loading?: boolean }
    new MutationObserver(() => (seen.loading ||= document.body.innerText.includes('Opening your Kametis'))).observe(document.body, { childList: true, subtree: true })
  })
  await page.getByRole('link', { name: /Bahria Savings/ }).click()
  await expect(page.getByRole('link', { name: 'Back' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Office Kameti' })).toBeVisible()
  expect(await page.evaluate(() => (window as { loading?: boolean }).loading)).toBeFalsy()
})

test('a sheet slides away, cannot be tapped while leaving, and the focus returns', async ({ page }) => {
  await home(page)
  await page.getByRole('link', { name: /Bahria Savings/ }).click()
  const trash = page.getByRole('button', { name: /delete/i })
  await trash.click()
  const dialog = page.locator('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: /cancel|keep/i }).click()
  await expect(dialog).toHaveAttribute('inert', '')
  await expect(dialog).toBeHidden()
  await expect(trash).toBeFocused()
  await trash.click()
  await expect(dialog).not.toHaveAttribute('inert')
  await expect(dialog.getByRole('button', { name: /cancel|keep/i })).toBeVisible()
})

test('with reduced motion a sheet opens and closes without moving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await home(page)
  await page.getByRole('link', { name: /Bahria Savings/ }).click()
  await page.getByRole('button', { name: /delete/i }).click()
  const dialog = page.locator('dialog')
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((node) => node.getAnimations().length)).toBe(0)
  await dialog.getByRole('button', { name: /cancel|keep/i }).click()
  await expect(dialog).toBeHidden()
})

/** How many animations long enough to be seen are running on the things that match. */
const moving = (page: Page, selector: string) =>
  page.evaluate((s) => [...document.querySelectorAll(s)].reduce((sum, node) => sum + node.getAnimations().filter((animation) => animation.playState === 'running' && Number(animation.effect!.getComputedTiming().duration) > 50).length, 0), selector)

/** No copies, no hidden originals, no rolling text, nothing still moving. */
async function atRest(page: Page) {
  await expect(page.locator('[data-overlay], .roll-rolling')).toHaveCount(0)
  await expect(page.locator('[data-face][style*="hidden"], [data-open-ring][style*="hidden"]')).toHaveCount(0)
  await expect(page.locator('[data-morph][style*="opacity"]')).toHaveCount(0)
  await expect.poll(() => moving(page, '*')).toBe(0)
}

test('a payment rolls the count, morphs the button and slides the rows, and Undo brings them back', async ({ page }) => {
  await page.goto('/kameti/mock-gulshan-family/payments')
  await page.getByRole('button', { name: /^Hamza, pending/ }).click()
  await expect.poll(() => moving(page, '[data-row]')).toBeGreaterThan(0)
  await expect(page.locator('.roll-rolling').first()).toBeAttached()
  // The drawn characters sit on the real ones: the last letter of "of 10 paid" does not move.
  const gap = await page.evaluate(() => {
    const roll = [...document.querySelectorAll('.roll-rolling')].find((node) => node.textContent?.endsWith('paid'))!
    const text = roll.querySelector('.roll-text')!.firstChild!
    const range = document.createRange()
    range.setStart(text, text.textContent!.length - 1)
    range.setEnd(text, text.textContent!.length)
    const real = range.getBoundingClientRect()
    const drawn = roll.querySelector(`[data-i="${text.textContent!.length - 1}"]`)!.getBoundingClientRect()
    return Math.max(Math.abs(real.left - drawn.left), Math.abs(real.top - drawn.top))
  })
  expect(gap).toBeLessThan(2)
  await expect(page.getByText('9 of 10 paid', { exact: true })).toBeVisible()
  await atRest(page)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('8 of 10 paid', { exact: true })).toBeVisible()
  await atRest(page)
})

test('the sheet slides between screens and ends in its own place', async ({ page }) => {
  await home(page)
  const top = () => page.locator('[data-sheet]').evaluate((node) => Math.round(node.getBoundingClientRect().top))
  const before = await top()
  await page.getByRole('link', { name: /Bahria Savings/ }).click()
  await expect.poll(() => moving(page, '[data-sheet]')).toBeGreaterThan(0)
  await atRest(page)
  expect(await top()).not.toBe(before)
  await page.goBack()
  await atRest(page)
  expect(await top()).toBe(before)
})

test('a Kameti opens out of its row, and Back closes it into the same row', async ({ page }) => {
  await home(page)
  await page.getByRole('link', { name: /Bahria Savings/ }).click()
  await expect(page.locator('[data-overlay]').first()).toBeAttached()
  await expect.poll(() => moving(page, '[data-orbit] > [data-pop]')).toBeGreaterThan(0)
  await atRest(page)
  await page.goBack()
  await expect(page.locator('[data-overlay]').first()).toBeAttached()
  await atRest(page)
})

test('the highlight glides between computer tabs', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 860 })
  await page.goto('/kameti/mock-gulshan-family/payments')
  await page.getByRole('link', { name: 'Members', exact: true }).click()
  await expect.poll(() => moving(page, '[data-thumb="tabs"]')).toBeGreaterThan(0)
  await atRest(page)
  await expect(page.locator('[data-thumb="tabs"]')).toHaveCount(1)
})

test('quick taps through several screens leave nothing behind', async ({ page }) => {
  await home(page)
  await page.getByRole('link', { name: /Bahria Savings/ }).click()
  await page.getByRole('link', { name: 'Back' }).click()
  await page.getByRole('link', { name: /Gulshan Family/ }).click()
  await page.goBack()
  await page.getByRole('button', { name: /more people/ }).click()
  await page.goBack()
  await page.getByRole('button', { name: 'Ali', exact: true }).click()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Office Kameti' })).toBeVisible()
  await atRest(page)
})

/** A finger drawn from the middle of `from` by `dy` pixels. */
async function pull(page: Page, from: Locator, dy: number) {
  const box = (await from.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + dy, { steps: 8 })
}

test('the Home sheet follows the finger, and settles open or back', async ({ page }) => {
  await home(page)
  const sheet = page.locator('[data-sheet]')
  const top = () => sheet.evaluate((node) => Math.round(node.getBoundingClientRect().top))
  const rest = await top()
  const handle = page.getByRole('button', { name: 'Show the whole list' })
  // Not far enough: it comes back.
  await pull(page, handle, -20)
  expect(await top()).toBeLessThan(rest)
  await page.mouse.up()
  await atRest(page)
  expect(await top()).toBe(rest)
  await pull(page, handle, -120)
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Show the circle' })).toBeVisible()
  await atRest(page)
  expect(await sheet.evaluate((node) => node.style.translate + node.style.boxShadow)).toBe('')
})

test('a pop-up can be dragged away, and springs back when let go early', async ({ page }) => {
  await page.goto('/kameti/mock-gulshan-family/manager')
  await page.getByRole('button', { name: 'More options' }).click()
  const dialog = page.locator('dialog')
  const grip = dialog.locator('[data-pull]')
  await atRest(page)
  await pull(page, grip, 30)
  await page.mouse.up()
  await expect(dialog).toBeVisible()
  await atRest(page)
  await pull(page, grip, 160)
  await page.mouse.up()
  await expect(dialog).toBeHidden()
  await page.getByRole('button', { name: 'More options' }).click()
  await expect(dialog).toBeVisible()
  await atRest(page)
  expect(await dialog.evaluate((node) => getComputedStyle(node).translate)).toMatch(/^(none|0px|0px 0px)$/)
})

test('with reduced motion a number, a row and the sheet change at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/kameti/mock-gulshan-family/payments')
  await page.getByRole('button', { name: /^Hamza, pending/ }).click()
  await expect(page.getByText('9 of 10 paid', { exact: true })).toBeVisible()
  await expect(page.locator('[data-overlay], .roll-rolling')).toHaveCount(0)
  expect(await moving(page, 'li[data-row], [data-sheet], [data-thumb]')).toBe(0)
})

test('a change just after a scroll does not throw the pinned buttons about', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 480 })
  await page.goto('/kameti/mock-gulshan-family/manager')
  await expect(page.getByRole('button', { name: /^Hamza, pending/ })).toBeVisible()
  await atRest(page)
  const ran = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame)
    window.scrollTo(0, 200)
    await frame()
    await frame()
    const scrolled = window.scrollY
    document.querySelector<HTMLElement>('[aria-label^="Hamza, pending"]')!.click()
    await frame()
    return { scrolled, parts: [...document.querySelectorAll('[data-part]')].reduce((sum, node) => sum + node.getAnimations().filter((animation) => Number(animation.effect!.getComputedTiming().duration) > 50 && 'transitionProperty' in animation === false && 'animationName' in animation === false).length, 0) }
  })
  expect(ran.scrolled).toBeGreaterThan(0)
  expect(ran.parts).toBe(0)
  await atRest(page)
})

test('turning the phone mid-move leaves everything in its place', async ({ page }) => {
  await home(page)
  await page.getByRole('link', { name: /Bahria Savings/ }).click()
  await page.setViewportSize({ width: 800, height: 400 })
  await atRest(page)
  await page.setViewportSize({ width: 412, height: 839 })
  await atRest(page)
  expect(await page.locator('[data-sheet]').evaluate((node) => node.getAnimations().length)).toBe(0)
})
