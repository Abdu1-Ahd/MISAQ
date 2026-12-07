import { useSyncExternalStore } from 'react'

/** Desktop = Tailwind `lg` (1024px), where Home becomes list + detail panes (Figma "Wide screens"). */
const QUERY = '(min-width: 1024px)'
const media = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null)

function subscribe(onChange: () => void) {
  const list = media()
  list?.addEventListener('change', onChange)
  return () => list?.removeEventListener('change', onChange)
}

export function useIsDesktop() {
  return useSyncExternalStore(subscribe, () => media()?.matches ?? false, () => false)
}
