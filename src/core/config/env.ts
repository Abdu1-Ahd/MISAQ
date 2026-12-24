import { z } from 'zod'

// Zod's compiled parsers use Function(), which the Content-Security-Policy does not allow.
z.config({ jitless: true })

// Vite and CI pass an unset variable as '', which means the same as absent.
const optional = z.string().trim().transform((value) => value || undefined).optional()

const envSchema = z.object({
  VITE_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  VITE_FIREBASE_API_KEY: optional,
  VITE_FIREBASE_AUTH_DOMAIN: optional,
  VITE_FIREBASE_PROJECT_ID: optional,
  VITE_FIREBASE_STORAGE_BUCKET: optional,
  VITE_FIREBASE_MESSAGING_SENDER_ID: optional,
  VITE_FIREBASE_APP_ID: optional,
  VITE_APP_CHECK_SITE_KEY: optional,
  VITE_MOCK_MODE: z.enum(['true', 'false']).default('true'),
  VITE_USE_EMULATOR: z.enum(['true', 'false']).default('false'),
}).superRefine((config, context) => {
  if (config.VITE_MOCK_MODE === 'false') {
    for (const key of ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID'] as const) {
      if (!config[key]) context.addIssue({ code: 'custom', path: [key], message: `${key} is required when mock mode is disabled` })
    }
  }
})

const parsed = envSchema.parse(import.meta.env)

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
