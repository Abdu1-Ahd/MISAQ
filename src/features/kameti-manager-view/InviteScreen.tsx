import { useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { Copy, MessageSquare } from 'lucide-react'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { inviteToken, replaceInvite } from '../../core/repository/inviteService'
import { formatInviteCode, isShortCode } from '../../utils/inviteCode'
import { gate } from '../kameti-shared/gate'
import { useKameti } from '../kameti-shared/useKameti'
import { KametiFrame } from './KametiFrame'
import { WhatsAppIcon } from './WhatsAppIcon'
import type { Kameti } from '../../types/kameti'

const inviteLink = (token: string) => `${window.location.origin}/join/${token}`

/** Invite (Figma M7): QR, the short code, WhatsApp, SMS and Copy, for a link that lasts 7 days (PRD F-42). */
export default function InviteScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const blocked = gate(data, true)
  if (blocked) return blocked
  const { kameti } = data.detail!
  if (kameti.status !== 'processing') return <Navigate to={`/kameti/${kameti.id}/manager`} replace />
  return (
    <KametiFrame data={data} title="Invite" back={`/kameti/${kameti.id}/members`}>
      <InviteBody key={kameti.id} kameti={kameti} />
    </KametiFrame>
  )
}

function InviteBody({ kameti }: { kameti: Kameti }) {
  const online = useOnlineStatus()
  const [note, setNote] = useState<{ text: string; error?: boolean }>()
  const [invite, setInvite] = useState<{ token?: string; failed?: boolean }>({})
  const [qr, setQr] = useState<{ link: string; image: string }>()
  const [replacing, setReplacing] = useState(false)
  const link = invite.token && inviteLink(invite.token)
  const code = invite.token && isShortCode(invite.token) ? formatInviteCode(invite.token) : undefined
  const message = `Join my Kameti "${kameti.name}" on MISAQ: ${link}${code ? `\nOr type the code ${code}` : ''}`

  useEffect(() => {
    if (invite.token) return
    let current = true
    inviteToken(kameti).then(
      (token) => current && setInvite({ token }),
      () => current && setInvite({ failed: true }),
    )
    return () => {
      current = false
    }
    // Runs on opening, and again when the connection changes while there is still no link.
  }, [online]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (link) void QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#111c2d', light: '#ffffff' } }).then((image) => setQr({ link, image }))
  }, [link])

  async function copy() {
    try {
      await navigator.clipboard.writeText(link!)
      setNote({ text: 'Link copied' })
    } catch {
      setNote({ text: 'Could not copy. Long-press the link to copy it.', error: true })
    }
  }

  async function replace() {
    setReplacing(true)
    setNote(undefined)
    try {
      setInvite({ token: await replaceInvite(kameti) })
      setNote({ text: 'New link made. The old one is off.' })
    } catch {
      setNote({ text: 'Not saved. Check your internet.', error: true })
    }
    setReplacing(false)
  }

  const action = 'flex min-w-16 flex-col items-center gap-1.5 text-base font-semibold'
  const circle = 'flex size-14 items-center justify-center rounded-full'

  if (!link) {
    return (
      <p role="status" className="py-8 text-center text-base text-ink-muted">
        {invite.failed ? 'Could not get the link. Check your internet and open Invite again.' : 'Getting the link…'}
      </p>
    )
  }
  return (
    <div data-flow className="flex flex-col items-center gap-3 pb-2 text-center">
      <div className="rounded-2xl border border-border-subtle bg-card p-3">
        {qr?.link === link ? <img src={qr.image} alt={`QR code for ${link}`} className="animate-enter size-40" /> : <div className="size-40" />}
      </div>
      {code ? (
        <p className="flex flex-col">
          <span className="text-base text-ink-muted">Scan, or type this code</span>
          <span data-testid="invite-code" className="text-3xl font-extrabold tracking-widest">{code}</span>
        </p>
      ) : (
        <p className="max-w-full truncate text-base text-ink-muted">{link}</p>
      )}
      <div className="flex gap-6">
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className={action}>
          <span className={`${circle} bg-primary text-on-primary`}>
            <WhatsAppIcon className="size-6" />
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
      {note && (
        <p role={note.error ? 'alert' : 'status'} className={`text-base font-semibold ${note.error ? 'text-danger-dark' : 'text-success-dark'}`}>
          {note.text}
        </p>
      )}
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <p className="text-base text-ink-muted">Works for 7 days.</p>
        <button type="button" disabled={replacing} onClick={() => void replace()} className="touch-target text-base font-bold text-primary disabled:opacity-50">
          New link
        </button>
      </div>
    </div>
  )
}
