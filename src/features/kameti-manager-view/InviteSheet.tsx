import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Copy, MessageSquare, Share2 } from 'lucide-react'
import { BottomSheet, useToast } from '../../components'
import type { Kameti } from '../../types/kameti'

const inviteLink = (kameti: Pick<Kameti, 'id'>) => `${window.location.origin}/join/${kameti.id}`

/** S-07 Invite: QR code + WhatsApp / SMS / Copy for the join link. */
export function InviteSheet({ kameti, open, onClose }: { kameti: Kameti; open: boolean; onClose: () => void }) {
  const showToast = useToast()
  const [qr, setQr] = useState<string>()
  const link = inviteLink(kameti)
  const message = `Join my Kameti "${kameti.name}" on MISAQ: ${link}`

  useEffect(() => {
    if (open) void QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#111c2d', light: '#ffffff' } }).then(setQr)
  }, [open, link])

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      showToast({ message: 'Link copied', tone: 'success' })
    } catch {
      showToast({ message: 'Could not copy. Long-press the link to copy it.', tone: 'error' })
    }
  }

  const action = 'flex flex-col items-center gap-1.5 text-sm font-medium text-ink'
  const circle = 'flex size-14 items-center justify-center rounded-full'

  return (
    <BottomSheet open={open} onClose={onClose} title="Invite">
      <div className="flex flex-col items-center gap-5 pb-2">
        <div className="rounded-2xl border border-border-subtle bg-card p-3">
          {qr ? <img src={qr} alt={`QR code for ${link}`} className="size-40" /> : <div className="size-40" />}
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
      </div>
    </BottomSheet>
  )
}
