import { defineConfig, devices } from '@playwright/test'

// E2E smoke tests build the app in mock mode (whatever .env says, never against a real project) and serve it.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://127.0.0.1:4173',
  },
  webServer: {
    command: 'npm run build && npm run preview',
    env: { VITE_MOCK_MODE: 'true' },
    port: 4173,
    timeout: 180_000,
    // A server already on this port could be a real-data build.
    reuseExistingServer: false,
  },
  projects: [{ name: 'chromium', use: { ...devices['Pixel 7'] } }],
})
