// After sign-up: "Welcome" (Figma U4), then "Choose your picture" (U5).
import { useEffect, useState } from 'react'
import { Button, InlineError } from '../../components'
import { AVATARS } from '../../components/circle/avatars'
import { Seat } from '../../components/circle/Seat'
import { PICTURE_NAMES, type PictureName } from '../../core/config/constants'
import { userRepository } from '../../core/repository/userRepository'
import type { UserProfile } from '../../types/user'
import { cn } from '../../utils/cn'
import { AuthScreen, FacesCircle } from './parts'

export function Welcome({ name, onDone }: { name: string; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 2000)
    return () => clearTimeout(timer)
  }, [onDone])
  return (
    <main className="relative flex min-h-dvh overflow-x-clip flex-col justify-center bg-primary text-on-primary lg:h-dvh lg:flex-row lg:overflow-clip">
      <div className="relative mx-auto h-[26rem] w-full max-w-(--app-col) lg:mx-0 lg:h-auto lg:w-[52%] lg:max-w-none">
        <FacesCircle />
        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 lg:top-[55%] lg:right-0 lg:bottom-auto lg:left-auto lg:translate-x-1/2 lg:-translate-y-1/2">
          <Seat state="me" size={72} name={name} />
        </div>
      </div>
      <div className="px-4 pt-10 text-center lg:flex lg:flex-1 lg:flex-col lg:justify-center lg:pt-[10vh] lg:pl-16 lg:text-left">
        <h1 className="text-[28px] leading-9 font-extrabold">Welcome, {name.split(/\s+/)[0]}</h1>
        <p className="text-base text-on-primary-soft">Your seat is ready</p>
      </div>
      {/* A tap anywhere moves on. */}
      <button type="button" aria-label="Continue" onClick={onDone} className="absolute inset-0 cursor-default" />
    </main>
  )
}

export function ChoosePicture({ profile, onDone }: { profile: UserProfile; onDone: () => void }) {
  const [picture, setPicture] = useState<PictureName>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)

  async function finish() {
    if (!picture) return onDone()
    setSaving(true)
    setError(false)
    try {
      await userRepository.save({ ...profile, picture, updatedAt: new Date().toISOString() })
      onDone()
    } catch {
      setError(true)
      setSaving(false)
    }
  }

  return (
    <AuthScreen title="Choose your picture" withMark={false} socket={<Seat state="me" size={72} name={profile.displayName} picture={picture && AVATARS[picture]} />}>
      <div role="group" aria-label="Pictures" className="grid grid-cols-4 justify-items-center gap-y-3 pt-2">
        {PICTURE_NAMES.map((option, index) => (
          <button
            key={option}
            type="button"
            aria-label={`Picture ${index + 1}`}
            aria-pressed={option === picture}
            onClick={() => setPicture(option)}
            className={cn('size-17 rounded-full border-3', option === picture ? 'border-turn' : 'border-transparent')}
          >
            <img src={AVATARS[option]} alt="" className="size-full rounded-full" />
          </button>
        ))}
      </div>
      {error && <InlineError message="Not saved. Try again." />}
      <Button loading={saving} onClick={() => void finish()} className="mt-2 min-h-14 w-full">
        {picture ? 'Done' : 'Skip for now'}
      </Button>
    </AuthScreen>
  )
}
