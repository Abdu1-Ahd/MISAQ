// What Sign in, Sign up and Choose picture share.
import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import google from '../../assets/google.svg'
import { Button, Input } from '../../components'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { FacesCircle } from '../../components/circle/FacesCircle'
import { cn } from '../../utils/cn'

export function AuthScreen({ title, socket, tall, withMark, children }: { title: string; socket: ReactNode; tall?: boolean; withMark?: boolean; children: ReactNode }) {
  return (
    <CircleScreen scope="seat" circle={<FacesCircle withMark={withMark && !tall} />} socket={<span data-face="me">{socket}</span>} circleClassName={tall ? 'min-h-44' : undefined}>
      <h1 className="text-center text-[26px] leading-8 font-extrabold text-ink">{title}</h1>
      {children}
    </CircleScreen>
  )
}

export type Method = 'google' | 'email'

export function MethodToggle({ value, onChange }: { value: Method; onChange: (value: Method) => void }) {
  return (
    <div role="radiogroup" aria-label="Sign in with" className="isolate flex rounded-button bg-primary-tint p-1">
      {(['google', 'email'] as const).map((method) => (
        <button
          key={method}
          type="button"
          role="radio"
          aria-checked={method === value}
          onClick={() => onChange(method)}
          className={cn('touch-target relative flex-1 rounded-xl text-base font-semibold transition-colors duration-[400ms]', method === value ? 'text-on-primary' : 'text-primary')}
        >
          {method === value && <span data-thumb="method" aria-hidden className="absolute inset-0 -z-10 rounded-[inherit] bg-primary" />}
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
