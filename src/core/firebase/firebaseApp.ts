import { getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { env, isFirebaseConfigured } from '../config/env'

export const firebaseApp: FirebaseApp | undefined = isFirebaseConfigured
  ? initializeApp({
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    })
  : getApps()[0]

// App Check (reCAPTCHA v3) — SECURITY.md §3 backstop. Loaded lazily so the shell
// chunk stays lean; skipped when no site key is configured (local/mock development).
if (firebaseApp && env.VITE_APP_CHECK_SITE_KEY) {
  const siteKey = env.VITE_APP_CHECK_SITE_KEY
  void import('firebase/app-check').then(({ initializeAppCheck, ReCaptchaV3Provider }) => {
    initializeAppCheck(firebaseApp, { provider: new ReCaptchaV3Provider(siteKey), isTokenAutoRefreshEnabled: true })
  })
}
