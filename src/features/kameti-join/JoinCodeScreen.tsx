import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { QrCode } from 'lucide-react'
import { Button, Input, Screen } from '../../components'
import { parseInviteCode } from './inviteCode'
import { QrScanner } from './QrScanner'

/** /join: scan an invite QR or type/paste the invite link or code, then continue to the S-08 join screen. */
export default function JoinCodeScreen() {
  const navigate = useNavigate()
  const { id } = useParams()
  const [scanning, setScanning] = useState(false)
  const [value, setValue] = useState(id ?? '')
  const [error, setError] = useState<string | null>(null)

  function open(input: string) {
    const code = parseInviteCode(input)
    if (!code) {
      setScanning(false)
      setError('That is not an invite link or code. Check it and try again.')
      return
    }
    navigate(`/join/${code}`)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    open(value)
  }

  return (
    <Screen title="Join a Kameti" back="/dashboard">
      {scanning ? (
        <>
          <QrScanner onResult={open} />
          <Button variant="secondary-outline" className="w-full" onClick={() => setScanning(false)}>
            Stop scanning
          </Button>
        </>
      ) : (
        <Button className="w-full" icon={<QrCode className="size-5" />} onClick={() => { setError(null); setScanning(true) }}>
          Scan QR code
        </Button>
      )}
      <p className="text-center text-sm font-medium text-ink-muted">or enter the invite</p>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Input
          label="Invite link or code"
          value={value}
          onChange={(event) => { setValue(event.target.value); setError(null) }}
          error={error ?? undefined}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Paste the link you were sent"
        />
        <Button type="submit" variant="secondary-outline" className="w-full" disabled={!value.trim()}>
          Continue
        </Button>
      </form>
    </Screen>
  )
}
