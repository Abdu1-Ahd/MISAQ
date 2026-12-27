// What Sign in, Sign up and Choose picture share.
import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import mark from '../../assets/app-icon.webp'
import google from '../../assets/google.svg'
import zain from '../../assets/zain.svg'
import { Button, Input } from '../../components'
import { AVATARS } from '../../components/circle/avatars'
import { Circle } from '../../components/circle/Circle'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { cn } from '../../utils/cn'

// In circle order from the front, as drawn (Figma I1).
// Decoration only: the glasses face is not one of the pictures to choose.
const FACES = [zain, AVATARS.noor, AVATARS.ali, AVATARS.hina, AVATARS.omar, AVATARS.sara, AVATARS.bilal]

export function FacesCircle({ withMark = true }: { withMark?: boolean }) {
  const wide = useIsDesktop()
  return (
    <Circle wide={wide} className="[--orbit-h:16.25rem]" seats={FACES.map((picture) => ({ id: picture, state: 'member' as const, picture }))}>
      {withMark && <img src={mark} alt="" className="size-14 rounded-2xl border-[1.5px] border-mint-border" />}
    </Circle>
  )
}

export function AuthScreen({ title, socket, tall, withMark, children }: { title: string; socket: ReactNode; tall?: boolean; withMark?: boolean; children: ReactNode }) {
  return (
    <CircleScreen circle={<FacesCircle withMark={withMark && !tall} />} socket={socket} circleClassName={tall ? 'min-h-44' : undefined}>
      <h1 className="text-center text-[26px] leading-8 font-extrabold text-ink">{title}</h1>
      {children}
    </CircleScreen>
  )
}

export type Method = 'google' | 'email'

export function MethodToggle({ value, onChange }: { value: Method; onChange: (value: Method) => void }) {
  return (
    <div role="radiogroup" aria-label="Sign in with" className="flex rounded-button bg-primary-tint p-1">
      {(['google', 'email'] as const).map((method) => (
        <button
          key={method}
          type="button"
          role="radio"
          aria-checked={method === value}
          onClick={() => onChange(method)}
          className={cn('touch-target flex-1 rounded-xl text-base font-semibold', method === value ? 'bg-primary text-on-primary' : 'text-primary')}
        >
          {method === 'google' ? 'Google' : 'Email'}
        </button>
      ))}
    </div>
  )
}

export function GoogleButton({ loading }: { loading: boolean }) {
  return (
    <Button type="submit" variant="ghost" loading={loading} icon={<img src={google} alt="" className="size-6" />} className="min-h-14 w-full gap-3! border-2 border-primary bg-card text-ink!">
      Continue with Google
    </Button>
  )
}

export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement> & { error?: string }) {
  const [shown, setShown] = useState(false)
  return (
    <Input
      {...props}
      label="Password"
      type={shown ? 'text' : 'password'}
      trailing={
        <button type="button" onClick={() => setShown(!shown)} className="touch-target -mr-2 shrink-0 px-2 text-base font-semibold text-primary">
          {shown ? 'Hide' : 'Show'}
        </button>
      }
    />
  )
}
