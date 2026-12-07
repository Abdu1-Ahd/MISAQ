/** Share via the platform sheet, falling back to clipboard copy. */
export async function shareLink(title: string, url: string): Promise<void> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, url })
      return
    } catch {
      return // user cancelled the share sheet
    }
  }
  await navigator.clipboard.writeText(url)
}
