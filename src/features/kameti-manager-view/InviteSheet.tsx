import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Copy, MessageSquare, Share2 } from 'lucide-react'
import { BottomSheet, useToast } from '../../components'
import { inviteToken, replaceInvite } from '../../core/repository/inviteService'
import type { Kameti } from '../../types/kameti'

const inviteLink = (token: string) => `${window.location.origin}/join/${token}`

/** S-07 Invite: QR code + WhatsApp / SMS / Copy for a join link that lasts 7 days (PRD F-42). */
export function InviteSheet({ kameti, open, onClose }: { kameti: Kameti; open: boolean; onClose: () => void }) {
  const showToast = useToast()
  const [invite, setInvite] = useState<{ token?: string; failed?: boolean }>({})
  const [qr, setQr] = useState<{ link: string; image: string }>()
  const [replacing, setReplacing] = useState(false)
  const link = invite.token && inviteLink(invite.token)
  const message = `Join my Kameti "${kameti.name}" on MISAQ: ${link}`

  useEffect(() => {
    if (!open) return
    inviteToken(kameti).then(
      (token) => setInvite({ token }),
      () => setInvite({ failed: true }),
    )
    // The token depends on which Kameti it is, not on later edits to it.
  }, [open, kameti.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (link) void QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#111c2d', light: '#ffffff' } }).then((image) => setQr({ link, image }))
  }, [link])

  async function copy() {
    try {
      await navigator.clipboard.writeText(link!)
      showToast({ message: 'Link copied', tone: 'success' })
    } catch {
      showToast({ message: 'Could not copy. Long-press the link to copy it.', tone: 'error' })
    }
  }

  async function replace() {
    setReplacing(true)
    try {
      setInvite({ token: await replaceInvite(kameti) })
      showToast({ message: 'New link made. The old one is off.', tone: 'success' })
    } catch {
      showToast({ message: 'Not saved. Check your internet.', tone: 'error' })
    }
    setReplacing(false)
  }

  const action = 'flex flex-col items-center gap-1.5 text-sm font-medium text-ink'
  const circle = 'flex size-14 items-center justify-center rounded-full'

  return (
    <BottomSheet open={open} onClose={onClose} title="Invite">
      <div className="flex flex-col items-center gap-5 pb-2">
        {!link ? (
          <p role="status" className="py-8 text-center text-base text-ink-muted">
            {invite.failed ? 'Could not get the link. Check your internet and open Invite again.' : 'Getting the link…'}
          </p>
        ) : (
          <>
            <div className="rounded-2xl border border-border-subtle bg-card p-3">
              {qr?.link === link ? <img src={qr.image} alt={`QR code for ${link}`} className="size-40" /> : <div className="size-40" />}
            </div>
            <p className="max-w-full truncate text-sm text-ink-muted">{link}</p>
            <div className="flex gap-8">
              <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className={action}>
                <span className={`${circle} bg-primary text-on-primary`}>
                  <Share2 className="size-6" />
                </span>
                WhatsApp
              </a>
              <a href={`sms:?&body=${encodeURIComponent(message)}`} className={action}>
                <span className={`${circle} bg-mint-subtle text-primary`}>
                  <MessageSquare className="size-6" />
                </span>
                SMS
              </a>
              <button type="button" onClick={() => void copy()} className={action}>
                <span className={`${circle} bg-mint-subtle text-primary`}>
                  <Copy className="size-6" />
                </span>
                Copy
              </button>
            </div>
            <p className="text-sm text-ink-muted">Works for 7 days.</p>
            <button type="button" disabled={replacing} onClick={() => void replace()} className="touch-target text-base font-semibold text-primary underline disabled:opacity-50">
              Make a new link
            </button>
          </>
        )}
      </div>
    </BottomSheet>
  )
}
