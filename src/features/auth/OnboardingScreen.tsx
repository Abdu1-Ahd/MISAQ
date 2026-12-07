import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Input, InlineError, Screen } from '../../components'
import { userRepository } from '../../core/repository/userRepository'
import { useAuthStore } from './authStore'
import type { UserId } from '../../types/common'

const PHONE_PATTERN = /^03\d{9}$/

function validateName(name: string): string | undefined {
  return name.trim().length < 2 ? 'Enter your name (at least 2 letters).' : undefined
}

function validatePhone(phone: string): string | undefined {
  return PHONE_PATTERN.test(phone) ? undefined : 'Enter an 11-digit mobile number, e.g. 03001234567.'
}

/** S-02 Name & phone setup, shown once after the first Google sign-in (PRD F-02). */
export default function OnboardingScreen() {
  const uid = useAuthStore((state) => state.uid)
  const setOnboardingComplete = useAuthStore((state) => state.setOnboardingComplete)
  const navigate = useNavigate()
  // Where the user was heading (usually an invite link) before onboarding interrupted.
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard'
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [touched, setTouched] = useState({ name: false, phone: false })
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const nameError = touched.name ? validateName(name) : undefined
  const phoneError = touched.phone ? validatePhone(phone) : undefined
  const valid = !validateName(name) && !validatePhone(phone)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!valid || !uid) return
    setSaving(true)
    setSaveError(null)
    try {
      const existing = await userRepository.getById(uid as UserId)
      const email = existing?.email ?? (await currentEmail())
      const nowIso = new Date().toISOString()
      await userRepository.save({
        id: uid as UserId,
        displayName: name.trim(),
        email,
        phone: `+92${phone.slice(1)}`,
        onboardingComplete: true,
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      })
      setOnboardingComplete(true)
      navigate(from, { replace: true })
    } catch {
      setSaveError('Could not save your details. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen
      footer={
        <>
          {saveError && <InlineError message={saveError} />}
          <Button type="submit" form="details-form" loading={saving} disabled={!valid} className="w-full">
            Continue
          </Button>
        </>
      }
    >
    <form id="details-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 pt-4">
      <h1 className="text-2xl font-bold text-ink">Your details</h1>
      <Input
        label="Name"
        placeholder="Full name"
        autoComplete="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onBlur={() => setTouched((t) => ({ ...t, name: true }))}
        error={nameError}
      />
      <Input
        label="Mobile"
        placeholder="03001234567"
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        maxLength={11}
        value={phone}
        onChange={(event) => setPhone(event.target.value.replace(/\D/g, ''))}
        onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
        error={phoneError}
      />
    </form>
    </Screen>
  )
}

async function currentEmail(): Promise<string> {
  return (await import('../../core/repository/authService')).currentEmail()
}
