import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Camera, Keyboard, QrCode } from 'lucide-react'
import { Button, ButtonLink, Input, StatusScreen } from '../../components'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { Seat } from '../../components/circle/Seat'
import { EmptyCircle } from '../../components/circle/states'
import { parseInviteCode } from './inviteCode'
import { QrScanner, type CameraProblem } from './QrScanner'

const NOT_AN_INVITE = 'This isn’t a MISAQ invite. Check the code and try again.'
const choice = 'flex aspect-square flex-col items-center justify-center gap-3 rounded-2xl text-lg font-bold'

/** /join (Figma J1, J2, J5, J10). The choice is in the address, so Back works and the camera stops on leaving. */
export default function JoinCodeScreen() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const step = params.get('with')

  function open(input: string) {
    const code = parseInviteCode(input)
    if (code) navigate(`/join/${code}`)
    return !!code
  }

  if (step === 'scan') return <Scan onText={(text) => open(text) || navigate('/join?with=code', { replace: true, state: { bad: true } })} />
  if (step === 'code') return <Code onSubmit={open} />
  return (
    <CircleScreen back="/dashboard" title="Join a Kameti" subtitle="Use your invite" circle={<EmptyCircle />} socket={<Seat state="open" size={60} />}>
      <div className="grid grid-cols-2 gap-3 pb-4">
        <Link to="/join?with=scan" className={`${choice} bg-primary text-on-primary`}>
          <Camera aria-hidden className="size-8" /> Scan
        </Link>
        <Link to="/join?with=code" className={`${choice} bg-mint-subtle text-ink`}>
          <Keyboard aria-hidden className="size-8" /> Code
        </Link>
      </div>
    </CircleScreen>
  )
}

function Scan({ onText }: { onText: (text: string) => void }) {
  const [problem, setProblem] = useState<CameraProblem | null>(null)
  const typeIt = (variant: 'primary' | 'tonal') => (
    <ButtonLink to="/join?with=code" replace variant={variant} className="w-full">Type the code</ButtonLink>
  )

  if (problem) {
    return (
      <StatusScreen
        back="/join"
        title="MISAQ can’t use your camera"
        message={problem === 'blocked' ? 'Allow the camera in your browser settings, or type the code.' : 'This browser cannot use the camera. Type the code instead.'}
        action={
          <div className="flex flex-col gap-2">
            {typeIt('primary')}
            {/* Dropping the problem mounts the scanner again, which asks for the camera again. */}
            <Button variant="tonal" className="w-full" onClick={() => setProblem(null)}>
              Try again
            </Button>
          </div>
        }
      />
    )
  }
  return (
    <CircleScreen
      back="/join"
      title="Scan the invite"
      subtitle="Point your camera at the QR code."
      circle={
        <div className="flex flex-1 items-center justify-center p-6">
          <QrScanner onResult={onText} onProblem={setProblem} />
        </div>
      }
    >
      <div className="text-center">
        <h2 className="text-xl font-extrabold">No QR code?</h2>
        <p className="text-base text-ink-muted">Type the code instead.</p>
      </div>
      {typeIt('tonal')}
    </CircleScreen>
  )
}

function Code({ onSubmit }: { onSubmit: (input: string) => boolean }) {
  const [value, setValue] = useState('')
  // A scanned QR that was not an invite lands here.
  const [bad, setBad] = useState(!!(useLocation().state as { bad?: boolean } | null)?.bad)

  function submit(event: FormEvent) {
    event.preventDefault()
    setBad(!onSubmit(value))
  }

  return (
    <CircleScreen back="/join" title="Join a Kameti" subtitle="Find your seat with the invite." circle={<EmptyCircle />} socket={<Seat state={bad ? 'alert' : 'open'} size={60} />}>
      <form onSubmit={submit} className="flex flex-col gap-2 pb-4">
        <Input
          label="Invite code"
          value={value}
          onChange={(event) => { setValue(event.target.value); setBad(false) }}
          error={bad ? NOT_AN_INVITE : undefined}
          // Older codes are case-sensitive, so the keyboard must not capitalise.
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="K7MP-4RTX"
        />
        <Button type="submit" className="mt-2 w-full">
          Continue
        </Button>
        <ButtonLink to="/join?with=scan" replace variant="tonal" className="w-full">
          <QrCode className="size-5" /> Scan QR code
        </ButtonLink>
      </form>
    </CircleScreen>
  )
}
