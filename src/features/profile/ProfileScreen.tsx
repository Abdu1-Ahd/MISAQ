import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { Button, ConfirmDialog, InlineError, Input, useToast } from '../../components'
import { AVATARS } from '../../components/circle/avatars'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { FacesCircle } from '../../components/circle/FacesCircle'
import { PicturePicker } from '../../components/circle/PicturePicker'
import { Seat } from '../../components/circle/Seat'
import type { PictureName } from '../../core/config/constants'
import { AppError } from '../../core/errors/AppError'
import { accountBlocker, unsentCount, usesPassword } from '../../core/repository/authService'
import { userRepository } from '../../core/repository/userRepository'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { mobileError, toLocalMobile } from '../../utils/phone'
import { useAuthStore } from '../auth/authStore'
import type { UserId } from '../../types/common'
import type { UserProfile } from '../../types/user'

/** Delete account: checking or deleting, asking to confirm, or why not. */
type Deletion = { busy?: boolean; asking?: boolean; blocked?: string; needsPassword?: boolean; wrongPassword?: boolean }

/** Profile (Figma P1, W6) and, at `?step=picture`, Change picture (P3, W7). */
export default function ProfileScreen() {
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const signOut = useAuthStore((state) => state.signOut)
  const deleteAccount = useAuthStore((state) => state.deleteAccount)
  const showToast = useToast()
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const { key } = useLocation()
  const [params, setParams] = useSearchParams()
  const picking = params.get('step') === 'picture'

  const [profile, setProfile] = useState<UserProfile>()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [picture, setPicture] = useState<PictureName>()
  /** A face lands in the seat only when one was tapped, not when the profile arrives. */
  const [tapped, setTapped] = useState(false)
  /** What is ringed on Change picture; dropped unless saved. */
  const [choice, setChoice] = useState<PictureName>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  /** Set while asking; the number of unsent changes that signing out would lose. */
  const [leaving, setLeaving] = useState<number>()
  const [deletion, setDeletion] = useState<Deletion>({})
  const [password, setPassword] = useState('')

  useEffect(() => {
    if (!uid) return
    void userRepository.getById(uid).then((found) => {
      setProfile(found)
      setName(found?.displayName ?? '')
      setPhone(toLocalMobile(found?.phone ?? ''))
      setPicture(found?.picture)
      setChoice(found?.picture)
    })
  }, [uid])

  const nameError = name.trim().length < 2 ? 'Enter your name (at least 2 letters).' : undefined
  const phoneError = mobileError(phone)

  /** Saves over the stored profile; false (and a line on the page) if it could not. */
  async function store(changes: Partial<UserProfile>) {
    setSaving(true)
    setError(false)
    try {
      const next = { ...profile!, ...changes, updatedAt: new Date().toISOString() }
      await userRepository.save(next)
      setProfile(next)
      showToast({ message: 'Saved', tone: 'success' })
      return true
    } catch {
      setError(true)
      return false
    } finally {
      setSaving(false)
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!profile || nameError || phoneError) return
    // The line beside the number says who sees it, so saving it here shares it, as joining does.
    if (await store({ displayName: name.trim(), phone: `+92${phone.slice(1)}`, phoneShared: true, ...(picture ? { picture } : {}) })) navigate('/dashboard')
  }

  function changePicture() {
    setChoice(picture)
    setError(false)
    setParams({ step: 'picture' })
  }

  // Opened straight from an address there is nothing to go back to.
  const closePicture = () => (key === 'default' ? setParams({}, { replace: true }) : navigate(-1))

  async function savePicture() {
    if (!profile || !choice || !(await store({ picture: choice }))) return
    setPicture(choice)
    closePicture()
  }

  async function askDelete() {
    setDeletion({ busy: true })
    try {
      const blocked = await accountBlocker(uid!)
      setPassword('')
      setDeletion(blocked ? { blocked } : { asking: true, needsPassword: await usesPassword() })
    } catch {
      setDeletion({ blocked: 'Could not check. Try again with internet.' })
    }
  }

  async function confirmDelete() {
    const { needsPassword } = deletion
    if (needsPassword && !password) return
    setDeletion({ asking: true, needsPassword, busy: true })
    try {
      await deleteAccount(password || undefined)
    } catch (failure) {
      const reason = failure instanceof AppError ? (failure.cause as { code?: string } | undefined)?.code : undefined
      if (reason === 'auth/invalid-credential' || reason === 'auth/wrong-password') return setDeletion({ asking: true, needsPassword, wrongPassword: true })
      // Our own explanations, and a blocked popup, which the person can fix; anything else gets the plain line.
      const explained = failure instanceof AppError && (failure.code === 'validation' || reason === 'auth/popup-blocked')
      setDeletion({ blocked: explained ? failure.message : 'Your account was not deleted. Try again.' })
    }
  }

  const shown = picking ? choice : picture
  const seat = <Seat key={shown} className={tapped ? 'animate-land' : undefined} state="member" size={72} name={profile?.displayName} picture={shown && AVATARS[shown]} />
  const firstName = desktop && <span className="max-w-24 truncate text-sm font-bold">{profile?.displayName.split(/\s+/)[0]}</span>
  const failed = error && <InlineError message="Not saved. Try again." />
  const title = picking ? 'Change picture' : 'Profile'

  return (
    <CircleScreen
      title={desktop ? undefined : 'Profile'}
      {...(picking ? { onBack: closePicture } : { back: '/dashboard' })}
      // Low enough on a phone to stay clear of the title.
      circle={<FacesCircle withMark={desktop} className="[--orbit-h:10rem]" />}
      circleClassName="min-h-52"
      socket={
        picking ? (
          <span className="flex flex-col items-center">
            {seat}
            {firstName}
          </span>
        ) : (
          <button type="button" onClick={changePicture} disabled={!profile} aria-label="Change picture" className="relative flex flex-col items-center rounded-full text-ink">
            {seat}
            {firstName}
            <span aria-hidden className="absolute -top-1 -right-1 flex size-[32px] items-center justify-center rounded-full border-2 border-card bg-primary text-on-primary">
              <Pencil className="size-[16px]" />
            </span>
          </button>
        )
      }
    >
      {desktop ? <h1 className="text-2xl font-extrabold">{title}</h1> : picking && <h2 className="text-center text-2xl font-extrabold">{title}</h2>}
      {picking ? (
        <>
          <PicturePicker value={choice} onChange={(name) => { setTapped(true); setChoice(name) }} />
          {failed}
          <Button loading={saving} disabled={!choice} onClick={() => void savePicture()} className="mt-2 min-h-14 w-full">
            Save picture
          </Button>
        </>
      ) : (
        <>
          <form data-flow onSubmit={save} noValidate className="flex flex-col gap-2">
            <PicturePicker row value={picture} onChange={(name) => { setTapped(true); setPicture(name) }} />
            <Input label="Name" maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} error={profile && name ? nameError : undefined} />
            <Input
              label="Mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              hint="Only people in your Kameti see it"
              value={phone}
              onChange={(event) => setPhone(toLocalMobile(event.target.value))}
              error={profile && phone ? phoneError : undefined}
            />
            {failed}
            <Button type="submit" loading={saving} disabled={!profile || !!nameError || !!phoneError} className="w-full">
              Save
            </Button>
          </form>
          <Button variant="secondary-outline" className="mt-2 w-full bg-primary-tint" onClick={() => void unsentCount().then(setLeaving)}>
            Sign out
          </Button>
          {deletion.blocked && <InlineError message={deletion.blocked} />}
          <button type="button" disabled={deletion.busy} className="touch-target w-full rounded-xl text-base font-semibold text-danger hover:bg-danger-light disabled:opacity-50" onClick={() => void askDelete()}>
            Delete account
          </button>
        </>
      )}
      <ConfirmDialog
        open={leaving !== undefined}
        title="Sign out?"
        message={leaving ? `${leaving} change${leaving === 1 ? ' has' : 's have'} not been saved online. Signing out deletes ${leaving === 1 ? 'it' : 'them'}.` : 'Your Kametis stay safe. Sign in again to see them.'}
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        danger={!!leaving}
        onConfirm={() => void signOut()}
        onCancel={() => setLeaving(undefined)}
      />
      <ConfirmDialog
        open={!!deletion.asking}
        title="Delete your account?"
        message={`This removes your name, mobile, email and sign-in. Finished Kameti records keep your name. ${deletion.needsPassword ? 'Type your password to continue.' : 'Google may ask you to sign in again.'} You can’t undo this.`}
        confirmLabel="Delete account"
        cancelLabel="Keep my account"
        danger
        loading={deletion.busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => !deletion.busy && setDeletion({})}
      >
        {deletion.needsPassword && (
          <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} error={deletion.wrongPassword ? 'That password is wrong. Your account was not deleted.' : undefined} />
        )}
      </ConfirmDialog>
    </CircleScreen>
  )
}
