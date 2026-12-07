import { z } from 'zod'

const envSchema = z.object({
  VITE_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  VITE_FIREBASE_API_KEY: z.string().trim().min(1).optional(),
  VITE_FIREBASE_AUTH_DOMAIN: z.string().trim().min(1).optional(),
  VITE_FIREBASE_PROJECT_ID: z.string().trim().min(1).optional(),
  VITE_FIREBASE_STORAGE_BUCKET: z.string().trim().min(1).optional(),
  VITE_FIREBASE_MESSAGING_SENDER_ID: z.string().trim().min(1).optional(),
  VITE_FIREBASE_APP_ID: z.string().trim().min(1).optional(),
  VITE_APP_CHECK_SITE_KEY: z.string().trim().min(1).optional(),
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
