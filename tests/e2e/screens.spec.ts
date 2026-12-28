import { expect, test, type Page } from '@playwright/test'

// Every screen the sample data reaches: nothing scrolls sideways, the title never lands on a face,
// everything tapped is 48px, and no text is under 14px.

const k = (id: string, screen: string) => `/kameti/mock-${id}/${screen}`
const SCREENS = [
  '/dashboard',
  '/dashboard?archive=1',
  '/dashboard?kameti=mock-office-kameti&person=member-ali',
  '/profile',
  '/profile?step=picture',
  '/join',
  '/join?with=code',
  '/kameti/create',
  ...['manager', 'payments', 'members', 'history', 'edit', 'turns'].map((screen) => k('gulshan-family', screen)),
  `${k('gulshan-family', 'manager')}?person=member-ali`,
  ...['manager', 'members', 'invite', 'start', 'edit'].map((screen) => k('bahria-savings', screen)),
  ...['contributor', 'turns', 'history'].map((screen) => k('office-kameti', screen)),
  k('clifton-committee', 'contributor'),
  '/nowhere',
]

const SIZES = [
  { name: 'phone', width: 360, height: 800, text: 100 },
  { name: 'computer', width: 1240, height: 900, text: 100 },
  { name: 'narrow', width: 320, height: 640, text: 100 },
  { name: 'large text', width: 360, height: 800, text: 200 },
]

function faults(page: Page) {
  return page.evaluate(() => {
    const found: string[] = []
    const shown = (element: Element) => {
      const box = element.getBoundingClientRect()
      // `sr-only` text is 1px: read aloud, not seen.
      return box.width > 1 && box.height > 1 && getComputedStyle(element).visibility === 'visible' && !element.closest('.sr-only')
    }
    const named = (element: Element) => (element.getAttribute('aria-label') ?? element.textContent ?? element.tagName).trim().slice(0, 30)

    if (document.documentElement.scrollWidth > window.innerWidth + 1) found.push('scrolls sideways')

    const title = document.querySelector('h1')
    if (title && shown(title)) {
      // The words themselves, not the full-width box round them.
      const texts = document.createTreeWalker(title.parentElement!, NodeFilter.SHOW_TEXT)
      const lines: DOMRect[] = []
      while (texts.nextNode()) {
        const range = document.createRange()
        range.selectNodeContents(texts.currentNode)
        lines.push(...range.getClientRects())
      }
      for (const face of document.querySelectorAll('[data-face], [data-more]')) {
        const box = face.getBoundingClientRect()
        if (shown(face) && lines.some((line) => line.left < box.right && box.left < line.right && line.top < box.bottom && box.top < line.bottom)) found.push('title touches a face')
      }
    }

    for (const control of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=radio]')) {
      // A switch or a file field is tapped through its label.
      const target = control.matches('input[type=checkbox], input[type=radio]') ? (control.closest('label') ?? control) : control
      const box = target.getBoundingClientRect()
      if (shown(target) && (box.width < 47.5 || box.height < 47.5)) found.push(`small: ${named(control)} ${Math.round(box.width)}x${Math.round(box.height)}`)
    }

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement!
      // Letters and marks inside a seat are pictures, hidden from screen readers.
      if (!walker.currentNode.textContent!.trim() || parent.closest('[aria-hidden=true]') || !shown(parent)) continue
      const size = parseFloat(getComputedStyle(parent).fontSize)
      if (size < 14) found.push(`${size}px text: ${walker.currentNode.textContent!.trim().slice(0, 30)}`)
    }
    return [...new Set(found)]
  })
}

for (const size of SIZES) {
  test(`every screen holds together: ${size.name}`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript((text) => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = `${text}%`)), size.text)
    const all: string[] = []
    for (const screen of SCREENS) {
      await page.goto(screen)
      await expect(page.getByRole('status').filter({ hasText: 'Opening your Kametis' })).toHaveCount(0)
      await expect(page.locator('main h1').first()).toBeAttached()
      // The faces and lists come from local data a moment after the frame.
      await page.waitForTimeout(400)
      for (const fault of await faults(page)) all.push(`${screen}: ${fault}`)
      await page.screenshot({ path: `test-results/screens/${size.name}-${screen.replace(/[^a-z0-9]+/gi, '_')}.png` })
    }
    expect(all).toEqual([])
  })
}
