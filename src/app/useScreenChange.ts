import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * A new screen (or Create step) starts at the top, its heading takes the focus and
 * names the tab. The heading can arrive late (lazy screen, data loading), so watch for it.
 */
export function useScreenChange() {
  const { pathname, state } = useLocation()
  const step = (state as { step?: number } | null)?.step

  useEffect(() => {
    window.scrollTo(0, 0)
    let focused = false
    const apply = () => {
      const heading = document.querySelector('h1')
      const text = heading?.textContent
      if (!heading || !text) return
      document.title = `${text} · MISAQ`
      if (focused) return
      focused = true
      // A field that asked for focus keeps it.
      if (document.activeElement?.matches('input, select, textarea')) return
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
    const observer = new MutationObserver(apply)
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    apply()
    return () => observer.disconnect()
  }, [pathname, step])
}
