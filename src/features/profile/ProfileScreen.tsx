import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { User } from 'lucide-react'
import { Button, ConfirmDialog, InlineError, Input, Screen, useToast } from '../../components'
import { accountBlocker, unsentCount, usesPassword } from '../../core/repository/authService'
import { AppError } from '../../core/errors/AppError'
import { userRepository } from '../../core/repository/userRepository'
import { useAuthStore } from '../auth/authStore'
import { mobileError, toLocalMobile } from '../../utils/phone'
import type { UserProfile } from '../../types/user'
import type { UserId } from '../../types/common'

/** Name + mobile form state shared by the S-13 screen (phones) and the desktop profile panel (Figma D-10). */
function useProfileForm(onSaved: () => void) {
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const signOut = useAuthStore((state) => state.signOut)
  const showToast = useToast()
  const [profile, setProfile] = useState<UserProfile>()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Set while asking whether to sign out and lose this many unsent changes. */
  const [unsent, setUnsent] = useState(0)
  const deleteAccount = useAuthStore((state) => state.deleteAccount)
  /** Delete account: checking or deleting, asking to confirm, or why not. */
  const [deletion, setDeletion] = useState<{ busy?: boolean; asking?: boolean; blocked?: string; needsPassword?: boolean }>({})
  const [password, setPassword] = useState('')

  useEffect(() => {
    if (!uid) return
    void userRepository.getById(uid).then((found) => {
      setProfile(found)
      setName(found?.displayName ?? '')
      setPhone(toLocalMobile(found?.phone ?? ''))
    })
  }, [uid])

  const nameError = name.trim().length < 2 ? 'Enter your name (at least 2 letters).' : undefined
  const phoneError = mobileError(phone)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!profile || nameError || phoneError) return
    setSaving(true)
    setError(null)
    try {
      await userRepository.save({ ...profile, displayName: name.trim(), phone: `+92${phone.slice(1)}`, updatedAt: new Date().toISOString() })
      showToast({ message: 'Saved', tone: 'success' })
      onSaved()
    } catch {
      setError('Not saved. Try again.')
    } finally {
      setSaving(false)
    }
  }

  const fields = (
    <>
      <Input label="Name" maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} error={profile && name ? nameError : undefined} />
      <Input
        label="Mobile"
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        value={phone}
        onChange={(event) => setPhone(toLocalMobile(event.target.value))}
        error={profile && phone ? phoneError : undefined}
      />
    </>
  )
  async function leave() {
    const waiting = await unsentCount()
    if (waiting) setUnsent(waiting)
    else await signOut()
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
    if (deletion.needsPassword && !password) return
    setDeletion({ busy: true })
    try {
      await deleteAccount(password || undefined)
    } catch (failure) {
      const reason = failure instanceof AppError ? (failure.cause as { code?: string } | undefined)?.code : undefined
      if (reason === 'auth/invalid-credential' || reason === 'auth/wrong-password') return setDeletion({ blocked: 'That password is wrong. Your account was not deleted.' })
      // Our own explanations, and a blocked popup, which the person can fix; anything else gets the plain line.
      const explained = failure instanceof AppError && (failure.code === 'validation' || reason === 'auth/popup-blocked')
      setDeletion({ blocked: explained ? failure.message : 'Your account was not deleted. Try again.' })
    }
  }

  const actions = (formId: string) => (
    <>
      {error && <InlineError message={error} />}
      <Button type="submit" form={formId} loading={saving} disabled={!profile || !!nameError || !!phoneError} className="w-full">
        Save
      </Button>
      <button type="button" className="touch-target w-full rounded-xl text-base font-semibold text-danger hover:bg-danger-light" onClick={() => void leave()}>
        Sign out
      </button>
      {deletion.blocked && <InlineError message={deletion.blocked} />}
      <button type="button" disabled={deletion.busy} className="touch-target w-full rounded-xl text-sm font-medium text-ink-muted underline hover:bg-danger-light disabled:opacity-50" onClick={() => void askDelete()}>
        Delete account
      </button>
      <ConfirmDialog
        open={!!deletion.asking}
        title="Delete your account?"
        message={`This removes your name, mobile number, email and sign-in. Finished Kameti records keep your name. ${deletion.needsPassword ? 'Type your password to continue.' : 'Google may ask you to sign in again.'} This cannot be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeletion({})}
      >
        {deletion.needsPassword && <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />}
      </ConfirmDialog>
      <ConfirmDialog
        open={unsent > 0}
        title="Sign out?"
        message={`${unsent} change${unsent === 1 ? ' has' : 's have'} not been saved online. Signing out deletes ${unsent === 1 ? 'it' : 'them'}.`}
        confirmLabel="Sign out"
        danger
        onConfirm={() => void signOut()}
        onCancel={() => setUnsent(0)}
      />
    </>
  )
  return { save, fields, actions }
}

/** S-13 Profile: edit name and mobile, sign out. */
export default function ProfileScreen() {
  const navigate = useNavigate()
  const form = useProfileForm(() => navigate('/dashboard'))
  return (
    <Screen title="Profile" back="/dashboard" footer={form.actions('profile-form')}>
      <span className="mx-auto mt-2 flex size-22 items-center justify-center rounded-full bg-mint-subtle text-primary">
        <User className="size-9" />
      </span>
      <form id="profile-form" onSubmit={form.save} noValidate className="flex flex-col gap-4">
        {form.fields}
      </form>
    </Screen>
  )
}

/** Desktop panel content (Figma D-10), shown in the top bar's popover. */
export function ProfilePanel({ onSaved }: { onSaved: () => void }) {
  const form = useProfileForm(onSaved)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 pr-10">
        <span className="flex size-12 items-center justify-center rounded-full bg-mint-subtle text-primary">
          <User className="size-6" />
        </span>
        <h2 className="text-xl font-bold text-ink">Profile</h2>
      </div>
      <form id="profile-panel-form" onSubmit={form.save} noValidate className="flex flex-col gap-4">
        {form.fields}
      </form>
      <div className="flex flex-col gap-1">{form.actions('profile-panel-form')}</div>
    </div>
  )
}
