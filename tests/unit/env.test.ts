import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const KEYS = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID']
const load = () => import('../../src/core/config/env')

describe('environment check', () => {
  beforeEach(() => {
    vi.resetModules()
    for (const key of [...KEYS, 'VITE_ENV', 'VITE_MOCK_MODE', 'VITE_USE_EMULATOR', 'VITE_APP_CHECK_SITE_KEY']) vi.stubEnv(key, undefined as unknown as string)
  })
  afterEach(() => vi.unstubAllEnvs())

  it('defaults to a mock development build', async () => {
    const { env, isMockMode, useEmulator, isFirebaseConfigured } = await load()
    expect(env.VITE_ENV).toBe('development')
    expect([isMockMode, useEmulator, isFirebaseConfigured]).toEqual([true, false, false])
  })

  it('trims values and treats blank as absent', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', '  key  ')
    vi.stubEnv('VITE_APP_CHECK_SITE_KEY', '   ')
    const { env } = await load()
    expect(env.VITE_FIREBASE_API_KEY).toBe('key')
    expect(env.VITE_APP_CHECK_SITE_KEY).toBeUndefined()
  })

  it.each([
    ['VITE_ENV', 'prod'],
    ['VITE_ENV', ''],
    ['VITE_MOCK_MODE', 'False'],
    ['VITE_MOCK_MODE', ''],
    ['VITE_USE_EMULATOR', '1'],
  ])('refuses %s=%o', async (key, value) => {
    vi.stubEnv(key, value)
    await expect(load()).rejects.toThrow(key)
  })

  it.each(KEYS)('needs %s when mock mode is off', async (missing) => {
    vi.stubEnv('VITE_MOCK_MODE', 'false')
    for (const key of KEYS) vi.stubEnv(key, key === missing ? ' ' : 'x')
    await expect(load()).rejects.toThrow(missing)
  })
})
