import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  // Which build a crash report came from: the commit in CI.
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(process.env.GITHUB_SHA?.slice(0, 12) ?? 'local') },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.png'],
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'MISAQ e Amanat',
        short_name: 'MISAQ',
        description: 'A clear, trusted home for every Kameti.',
        lang: 'en',
        dir: 'ltr',
        theme_color: '#114b47',
        background_color: '#f9faf7',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        categories: ['finance', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          
        ],
        shortcuts: [
          { name: 'Dashboard', url: '/dashboard' },
          { name: 'Create a Kameti', url: '/kameti/create' },
        ],
      },
      workbox: {
        // Must name a precached file: with '/' the service worker could not serve any page offline except the front one.
        navigateFallback: '/index.html',
        // Firebase's own sign-in pages live under /__/ and must reach the network.
        navigateFallbackDenylist: [/^\/__\//],
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        // Kept out of the precache: the installed-app icons (the phone fetches those itself), and fonts other than
        // basic Latin, which the browser downloads when a name needs them.
        globIgnores: ['icons/**', '**/*-latin-ext-*', '**/*-vietnamese-*', '**/*nastaliq*'],
      },
    }),
  ],
})
