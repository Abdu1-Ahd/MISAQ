import { defineConfig } from '@playwright/test'

// User journeys: several real users against the local Auth + Firestore emulators, on a production build.
// Run with `npm run test:journeys`. Demo values override .env, so no real project is ever contacted.
export default defineConfig({
  testDir: 'tests/journeys',
  outputDir: 'test-results/journeys',
  timeout: 90_000,
  expect: { timeout: 8_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  // No outside host resolves, whatever a test or the app asks for.
  use: { launchOptions: { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'] } },
  webServer: {
    command: 'npx vite build --outDir .journeys-dist && npx vite preview --outDir .journeys-dist --port 5190',
    env: {
      VITE_ENV: 'development',
      VITE_MOCK_MODE: 'false',
      VITE_USE_EMULATOR: 'true',
      VITE_FIREBASE_API_KEY: 'demo-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'demo-misaq.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'demo-misaq',
      VITE_FIREBASE_STORAGE_BUCKET: 'demo-misaq.appspot.com',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
      VITE_FIREBASE_APP_ID: '1:000000000000:web:demo',
    },
    port: 5190,
    timeout: 180_000,
    reuseExistingServer: false,
  },
})
