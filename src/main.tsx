import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import './index.css'
import App from './App.tsx'
import { watchForCrashes } from './core/errors/crashReport'
import { watchMotion } from './components/circle/motion'

watchForCrashes()
// Before the app draws: on phone Back the faces must be noted before the router changes the page.
watchMotion()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
