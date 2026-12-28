import { beforeEach, describe, expect, it, vi } from 'vitest'

const firebase = vi.hoisted(() => ({ signedIn: vi.fn(() => true), writeErrorReport: vi.fn(async (_report: unknown) => undefined) }))
const env = vi.hoisted(() => ({ isMockMode: false }))
vi.mock('../../src/core/firebase/errorReport', () => firebase)
vi.mock('../../src/core/config/env', () => env)

const load = () => import('../../src/core/errors/crashReport')
const INVITE = 'https://misaq-amanat.web.app/join/3f2b1c9e-8a7d-4e6f-9b0c-1d2e3f4a5b6c?src=qr'

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  env.isMockMode = false
  firebase.signedIn.mockReturnValue(true)
  const session = new Map<string, string>()
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => session.get(key) ?? null, setItem: (key: string, value: string) => void session.set(key, value) })
})

describe('what a crash report holds', () => {
  it.each([
    [`Failed to fetch ${INVITE}`, '3f2b1c9e'],
    ['No page at /join/3f2b1c9e-8a7d-4e6f-9b0c-1d2e3f4a5b6c', '3f2b1c9e'],
    ['Bad request ?token=abc123&x=1', 'abc123'],
    ['ayesha.khan@example.com is not allowed', 'ayesha'],
    ['Call +92 300 1234567 first', '1234567'],
    ['Call 03001234567 first', '03001234567'],
    ['Unexpected token, "Ayesha Khan" is not valid JSON', 'Ayesha'],
    ['No user Xk9dQ2mPz7LbR4tVw8NcY1sHf3Ja', 'Xk9dQ2'],
    ['token eyJhbGciOiJSUzI1NiIsImtpZCI6.eyJpc3MiOiJodHRwczovL3NlY3Vy.c2lnbmF0dXJlLXBhcnQtaGVyZQ', 'eyJ'],
    ['No member عائشہ خان', 'عائشہ'],
  ])('scrubs %s', async (text, secret) => {
    const { scrub } = await load()
    expect(scrub(text)).not.toContain(secret)
  })

  it('keeps an ordinary message readable', async () => {
    const { scrub } = await load()
    expect(scrub("Cannot read properties of undefined (reading 'name')")).toBe("Cannot read properties of undefined (reading 'name')")
  })

  it('keeps only code positions from a stack, never links or the message lines', async () => {
    const { buildReport } = await load()
    const error = new Error('Ayesha Khan\nsecond line')
    error.stack = [
      'Error: Ayesha Khan',
      'second line',
      '    at Object.save [as put] (https://misaq-amanat.web.app/assets/index-CRdxKzgJ.js?v=1:2:345)',
      `    at ${INVITE}:7:8`,
      `render@${INVITE}:9:10`,
    ].join('\n')
    expect(buildReport(error, '/').stack).toBe(['at Object.save [as put] (index-CRdxKzgJ.js:2:345)', 'at ? ((page):7:8)', 'at render ((page):9:10)'].join('\n'))
  })

  it('names the screen without any ids', async () => {
    const { screenPath } = await load()
    expect(screenPath('/join/3f2b1c9e-8a7d-4e6f-9b0c-1d2e3f4a5b6c')).toBe('/join/:id')
    expect(screenPath('/kameti/abc123/payments')).toBe('/kameti/:id/payments')
    expect(screenPath('/dashboard')).toBe('/dashboard')
    expect(screenPath('/sign-up')).toBe('/sign-up')
    expect(screenPath('/kameti/abc123/invite')).toBe('/kameti/:id/invite')
  })

  it('has only the allowed fields, within the size limits', async () => {
    const { buildReport } = await load()
    const error = new Error('x '.repeat(2000))
    error.stack = Array.from({ length: 500 }, () => '    at fn (https://a.test/assets/index.js:1:1)').join('\n')
    const report = buildReport(error, `/${'a/'.repeat(200)}`)
    expect(Object.keys(report).sort()).toEqual(['message', 'path', 'stack', 'version'])
    expect(report.message.length).toBeLessThanOrEqual(500)
    expect(report.stack.length).toBeLessThanOrEqual(2000)
    expect(report.path.length).toBeLessThanOrEqual(100)
    expect(report.version.length).toBeLessThanOrEqual(40)
  })
})

describe('sending a crash report', () => {
  it('sends one per session', async () => {
    const { reportCrash } = await load()
    await Promise.all([reportCrash(new Error('one')), reportCrash(new Error('two'))])
    await reportCrash(new Error('three'))
    expect(firebase.writeErrorReport).toHaveBeenCalledTimes(1)
  })

  it('does not send again after a reload in the same session', async () => {
    await (await load()).reportCrash(new Error('one'))
    vi.resetModules()
    await (await load()).reportCrash(new Error('two'))
    expect(firebase.writeErrorReport).toHaveBeenCalledTimes(1)
  })

  it('sends nothing in mock mode', async () => {
    env.isMockMode = true
    const { reportCrash } = await load()
    await reportCrash(new Error('one'))
    expect(firebase.writeErrorReport).not.toHaveBeenCalled()
  })

  it('waits for a signed-in user without using up the session report', async () => {
    firebase.signedIn.mockReturnValueOnce(false)
    const { reportCrash } = await load()
    await reportCrash(new Error('one'))
    await reportCrash(new Error('two'))
    expect(firebase.writeErrorReport).toHaveBeenCalledTimes(1)
  })

  it('never throws, and does not try again after a refusal', async () => {
    firebase.writeErrorReport.mockRejectedValue(new Error('permission-denied'))
    const { reportCrash } = await load()
    await expect(reportCrash(new Error('one'))).resolves.toBeUndefined()
    await reportCrash(new Error('two'))
    expect(firebase.writeErrorReport).toHaveBeenCalledTimes(1)
  })
})

it('removes a name held between nested quotes', async () => {
  const { scrub } = await load()
  expect(scrub('Unexpected token x, "{"name":"Ali Khan"}" is not valid JSON')).not.toContain('Ali')
})
