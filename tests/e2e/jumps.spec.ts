import { expect, test, type Page } from '@playwright/test'

// Nothing moves suddenly. After each tap every frame is watched: whatever moves more than a few
// pixels, appears or vanishes must be animating (itself or something round it), or have a copy
// travelling over it.

/** Watches the next second of frames and returns what jumped. */
function watch(page: Page) {
  return page.evaluate(() => {
    interface Seen {
      node: Element
      name: string
      box: DOMRect
      moving: boolean
    }
    const animating = (node: Element) => {
      for (let at: Element | null = node; at; at = at.parentElement) {
        if (at.getAnimations().some((animation) => animation.playState !== 'finished' && Number(animation.effect!.getComputedTiming().duration) > 50)) return true
      }
      return false
    }
    const read = () => {
      const found: Seen[] = []
      for (const node of document.querySelectorAll('h1, h2, p, li, label, button, a, input, select, img, [data-face]')) {
        if (node.closest('[data-overlay], .sr-only, .roll-ink')) continue
        const box = node.getBoundingClientRect()
        const style = getComputedStyle(node)
        if (box.width < 2 || box.height < 2 || box.bottom < 0 || box.top > innerHeight || style.visibility !== 'visible') continue
        const name = `${node.tagName.toLowerCase()} "${(node.getAttribute('aria-label') ?? node.textContent ?? '').trim().slice(0, 30)}"`
        found.push({ node, name, box, moving: animating(node) })
      }
      return found
    }
    const leaving = () => [...document.querySelectorAll('[data-leaving]')].map((overlay) => overlay.getBoundingClientRect())
    const overlays = () => [...document.querySelectorAll('[data-overlay]:not([data-leaving])')].map((overlay) => overlay.getBoundingClientRect())
    let above = overlays()
    const hits = (box: DOMRect, list: DOMRect[]) => list.some((other) => other.left < box.right && box.left < other.right && other.top < box.bottom && box.top < other.bottom)
    const wasCovered = (box: DOMRect) => hits(box, above)
    const covered = (box: DOMRect) => hits(box, overlays())
    // Without the tag: a Back link swapped for a Back button that looks the same is no jump.
    const label = (seen: Seen) => seen.name.slice(seen.name.indexOf(' '))
    const same = (a: Seen, b: Seen) => label(a) === label(b) && Math.abs(a.box.x - b.box.x) <= 4 && Math.abs(a.box.y - b.box.y) <= 4
    return new Promise<string[]>((resolve) => {
      const jumps = new Set<string>()
      let last = read()
      let copies = new Set(document.querySelectorAll('[data-leaving]'))
      let scrolled = window.scrollY
      const started = performance.now()
      const frame = () => {
        const now = read()
        // A scroll moves everything at once (the test itself scrolls to what it taps): not a jump.
        if (window.scrollY !== scrolled) {
          scrolled = window.scrollY
          last = now
        }
        const swapped = [...document.querySelectorAll('[data-leaving]')].some((copy) => !copies.has(copy))
        copies = new Set(document.querySelectorAll('[data-leaving]'))
        const before = new Map(last.map((seen) => [seen.node, seen]))
        const after = new Set(now.map((seen) => seen.node))
        for (const seen of now) {
          const old = before.get(seen.node)
          if (swapped || seen.moving || old?.moving || covered(seen.box) || wasCovered(seen.box)) continue
          if (!old) {
            if (!last.some((other) => same(other, seen))) jumps.add(`appeared: ${seen.name}`)
          } else if (Math.abs(old.box.x - seen.box.x) > 4 || Math.abs(old.box.y - seen.box.y) > 4) jumps.add(`moved: ${seen.name}`)
        }
        for (const seen of last) {
          if (!after.has(seen.node) && !seen.moving && !covered(seen.box) && !wasCovered(seen.box) && !hits(seen.box, leaving()) && !now.some((other) => same(other, seen))) jumps.add(`vanished: ${seen.name}`)
        }
        last = now
        above = overlays()
        if (performance.now() - started < 1200) requestAnimationFrame(frame)
        else resolve([...jumps])
      }
      requestAnimationFrame(frame)
    })
  })
}

type Step = [string, (page: Page) => Promise<unknown>, ('phone' | 'computer')?]

const button = (name: string | RegExp) => (page: Page) => page.getByRole('button', { name }).first().click()
const link = (name: string | RegExp) => (page: Page) => page.getByRole('link', { name }).first().click()
const radio = (name: RegExp) => (page: Page) => page.getByRole('radio', { name }).click()
const back = (page: Page) => page.goBack()

type Size = 'phone' | 'computer'
/** Some steps exist at one size only. */
const only = (size: Size, step: Step): Step => [step[0], step[1], size]

const WALKS: [string, Step[], Size?][] = [
  ['/dashboard', [['archive', button(/^Archive/)], ['archive shut', button(/^Archive/)], only('phone', ['whole list', button('Show the whole list')]), only('phone', ['circle', button('Show the circle')]), ['person', button('Ali')], ['person back', back], ['open row', link(/Bahria Savings/)], ['row back', back], ['profile', link('Profile')], ['profile back', back]]],
  ['/kameti/mock-gulshan-family/payments', [['got it', button(/pending\. Got it/)], ['undo', button('Undo')], ['members', link(/^Members/)], ['members back', back]], 'computer'],
  ['/kameti/mock-gulshan-family/payments', [['got it', button(/pending\. Got it/)], ['undo', button('Undo')]], 'phone'],
  ['/kameti/mock-gulshan-family/manager', [['menu', button('More options')], ['history', link('History')], ['history back', back]], 'phone'],
  ['/kameti/mock-gulshan-family/members', [['person', button(/Ali/)], ['person back', back]]],
  ['/kameti/mock-bahria-savings/members', [['invite', link(/Invite/)], ['invite back', back], ['turns', link(/Start|Set the turns/)]]],
  ['/kameti/mock-office-kameti/contributor', [['all turns', link('All turns')], ['turns back', back]], 'phone'],
  ['/kameti/create', [['name', (page) => page.getByLabel('Name').fill('Family')], ['running', radio(/Running/)], ['new', radio(/^New/)], ['next', button('Next')], ['next again', button('Next')], ['step back', back], ['first step', back]], 'phone'],
  ['/kameti/create', [['name', (page) => page.getByLabel('Name').fill('Family')], ['running', radio(/Running/)], ['new', radio(/^New/)]], 'computer'],
  ['/profile', [['picture', button('Change picture')], ['picture back', button('Back')]]],
]

for (const size of [{ name: 'phone' as const, width: 390, height: 844 }, { name: 'computer' as const, width: 1240, height: 900 }]) {
  test(`nothing jumps: ${size.name}`, async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize(size)
    page.setDefaultTimeout(1500)
    const all: string[] = []
    for (const [start, steps, only] of WALKS) {
      if (only && only !== size.name) continue
      await page.goto(start)
      await expect(page.locator('main h1').first()).toBeAttached()
      // The "ready offline" message sits over the buttons for a moment on a first visit.
      await expect(page.getByText('App ready to work offline')).toHaveCount(0, { timeout: 10_000 })
      await page.waitForTimeout(600)
      for (const [name, act, at] of steps) {
        if (at && at !== size.name) continue
        const jumps = watch(page).catch(() => [`left the page`])
        const done = await act(page).then(
          () => true,
          () => false,
        )
        const found = await jumps
        // A step that cannot be done would leave the rest of the walk unwatched.
        if (!done) {
          all.push(`${start} [${name}] could not be done`)
          break
        }
        all.push(...found.map((jump) => `${start} [${name}] ${jump}`))
        await page.waitForTimeout(300)
      }
    }
    expect(all).toEqual([])
  })
}
