// Crash reports. Nothing about a person may leave the phone: see docs/SECURITY.md.
import { isMockMode } from '../config/env'

const SENT_KEY = 'misaq-crash-sent'
// Every fixed part of a route (AppRouter). Anything else in a path is an id.
const ROUTE_WORDS = new Set(['', 'sign-in', 'onboarding', 'dashboard', 'archive', 'profile', 'sign-up', 'invite', 'join', 'kameti', 'create', 'manager', 'members', 'start', 'payments', 'history', 'edit', 'contributor', 'turns'])

export const screenPath = (pathname: string) => pathname.split('/').map((part) => (ROUTE_WORDS.has(part) ? part : ':id')).join('/')

/** For free text. A name outside quotes cannot be recognised, so app code must not put one in an error message. */
export const scrub = (text: string) =>
  text
    .replace(/["`][^]*["`]/g, '"…"') // quoted data, first quote to last: quotes nest, as in the JSON a parse error echoes
    .replace(/\S*(?:[/\\@]|[?&#][\w.-]+=)\S*/g, '…') // links, paths, emails, query strings
    .replace(/\+?\d[\d\s().-]{5,}\d/g, '…') // phone numbers
    .replace(/[\w-]{16,}/g, '…') // ids, invite tokens, keys
    .replace(/[^\x20-\x7e…]+/g, '…') // names in other scripts

// "at fn (file:line:col)" (Chrome) or "fn@file:line:col" (Safari, Firefox).
const FRAME = /^\s*(?:at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?|([^\s@]*)@(.*?):(\d+):(\d+))\s*$/

/** Rebuilt from code positions only: a script keeps its file name, any other address is dropped. */
function frames(stack: string): string {
  return stack
    .split('\n')
    .flatMap((line) => {
      const match = FRAME.exec(line)
      if (!match) return []
      const [name = '', url = '', row, column] = match[2] === undefined ? match.slice(5) : match.slice(1)
      const file = url.replace(/[?#].*/, '').split('/').pop() ?? ''
      return [`at ${/^[\w$.<>[\] ]{1,80}$/.test(name) ? name : '?'} (${/\.(?:m?js|tsx?)$/.test(file) ? file : '(page)'}:${row}:${column})`]
    })
    .slice(0, 20)
    .join('\n')
}

// The lengths are enforced again by the Rules (errors/{reportId}).
export const buildReport = (error: Error, pathname: string) => ({
  message: scrub(`${error.name}: ${error.message}`).slice(0, 500),
  stack: frames(error.stack ?? '').slice(0, 2000),
  path: screenPath(pathname).slice(0, 100),
  version: String(import.meta.env.VITE_APP_VERSION ?? 'dev').slice(0, 40),
})

let sent = false

/** At most one report per session. Never throws: a failing report must not become the next crash. */
export async function reportCrash(error: unknown): Promise<void> {
  if (isMockMode || sent || !(error instanceof Error)) return
  try {
    const report = buildReport(error, globalThis.location?.pathname ?? '/')
    const { signedIn, writeErrorReport } = await import('../firebase/errorReport')
    // Checked again after the wait; set before sending, so a refused or failed send is not retried.
    if (sent || sessionStorage.getItem(SENT_KEY) || !signedIn()) return
    sent = true
    sessionStorage.setItem(SENT_KEY, '1')
    await writeErrorReport(report)
  } catch {
    // Offline, blocked storage, refused write: there is nothing useful to do about it.
  }
}

/** Errors the screen's error boundary never sees: event handlers, timers, forgotten promises. */
export function watchForCrashes(): void {
  window.addEventListener('error', (event) => void reportCrash(event.error))
  window.addEventListener('unhandledrejection', (event) => void reportCrash(event.reason))
}
