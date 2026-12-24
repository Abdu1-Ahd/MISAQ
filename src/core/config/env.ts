// Plain checks, not zod: this file is in the first chunk every visitor downloads.
const raw = import.meta.env as Record<string, string | undefined>

// Vite and CI pass an unset variable as '', which means the same as absent.
const optional = (key: string) => raw[key]?.trim() || undefined

function choice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const value = (raw[key] ?? fallback) as T
  if (!allowed.includes(value)) throw new Error(`${key} must be one of: ${allowed.join(', ')}`)
  return value
}

const parsed = {
  VITE_ENV: choice('VITE_ENV', ['development', 'staging', 'production'], 'development'),
  VITE_FIREBASE_API_KEY: optional('VITE_FIREBASE_API_KEY'),
  VITE_FIREBASE_AUTH_DOMAIN: optional('VITE_FIREBASE_AUTH_DOMAIN'),
  VITE_FIREBASE_PROJECT_ID: optional('VITE_FIREBASE_PROJECT_ID'),
  VITE_FIREBASE_STORAGE_BUCKET: optional('VITE_FIREBASE_STORAGE_BUCKET'),
  VITE_FIREBASE_MESSAGING_SENDER_ID: optional('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  VITE_FIREBASE_APP_ID: optional('VITE_FIREBASE_APP_ID'),
  VITE_APP_CHECK_SITE_KEY: optional('VITE_APP_CHECK_SITE_KEY'),
  VITE_MOCK_MODE: choice('VITE_MOCK_MODE', ['true', 'false'], 'true'),
  VITE_USE_EMULATOR: choice('VITE_USE_EMULATOR', ['true', 'false'], 'false'),
}

if (parsed.VITE_MOCK_MODE === 'false') {
  const missing = (['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID'] as const).filter((key) => !parsed[key])
  if (missing.length) throw new Error(`Required when mock mode is disabled: ${missing.join(', ')}`)
}

if (parsed.VITE_ENV === 'production' && parsed.VITE_USE_EMULATOR === 'true') {
  throw new Error('VITE_USE_EMULATOR=true is not allowed in a production build.')
}

if (parsed.VITE_ENV === 'production' && parsed.VITE_MOCK_MODE === 'true') {
  throw new Error('VITE_MOCK_MODE=true is not allowed in a production build. Set VITE_MOCK_MODE=false and provide the Firebase configuration.')
}

export const env = parsed
export const isFirebaseConfigured = Boolean(
  env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_AUTH_DOMAIN && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID,
)
export const useEmulator = env.VITE_USE_EMULATOR === 'true'
export const isMockMode = env.VITE_MOCK_MODE === 'true'
