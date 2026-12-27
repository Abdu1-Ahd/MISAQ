import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, ChoiceGroup, InlineError, Input, Screen, Stepper, SwitchRow, ButtonLink } from '../../components'
import { DesktopTopBar } from '../profile/DesktopTopBar'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { userRepository } from '../../core/repository/userRepository'
import { MAX_MEMBER_CAP, MIN_MEMBER_CAP } from '../../core/config/constants'
import { useAuthStore } from '../auth/authStore'
import { cn } from '../../utils/cn'
import { AmountPicker, PRESET_AMOUNTS, PayoutSummary, amountError } from './KametiFields'
import type { FrequencyUnit, Kameti } from '../../types/kameti'
import type { KametiId, UserId } from '../../types/common'

const TITLES = ['Name your Kameti', 'Each member pays', 'How many members?']

/** S-04a/b/c Create a Kameti: name → amount → members & schedule (task T1). `?from=<id>` repeats an archived one. */
export default function CreateKametiScreen() {
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const [params] = useSearchParams()
  const location = useLocation()
  const [createdId, setCreatedId] = useState<KametiId>()
  const [name, setName] = useState('')
  const [amount, setAmount] = useState(10000)
  const [otherAmount, setOtherAmount] = useState(false)
  const [members, setMembers] = useState(10)
  const [frequency, setFrequency] = useState<FrequencyUnit>('months')
  const [isMember, setIsMember] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** The finished Kameti being renewed: its people come along (PRD F-37). */
  const [previous, setPrevious] = useState<Kameti>()

  const from = params.get('from')
  useEffect(() => {
    if (!from) return
    void kametiRepository.getById(from as KametiId).then((source) => {
      if (!source || source.managerId !== uid) return
      setPrevious(source)
      setIsMember(source.memberIds.includes(source.managerId))
      setName(source.name)
      setAmount(source.amount)
      setOtherAmount(!PRESET_AMOUNTS.includes(source.amount))
      setMembers(source.memberOrder.length)
      setFrequency(source.frequencyUnit)
    })
  }, [from, uid])

  // Same people in the same order; the Manager's own place follows the switch.
  const old = previous?.memberOrder ?? []
  const roster = uid ? [...(isMember && !old.includes(uid) ? [uid] : []), ...old.filter((member) => isMember || member !== uid)] : []
  const cap = Math.max(members, roster.length)

  const nameError = name.trim().length < 2 ? 'Enter a name (at least 2 letters).' : name.trim().length > 60 ? 'Keep the name under 60 letters.' : undefined
  // Each step is a history entry, so the phone's Back button goes back one step.
  // The browser keeps those entries across a reload, which empties the fields: only this form's own entries count.
  const [wizard] = useState(() => crypto.randomUUID())
  const entry = location.state as { step?: number; wizard?: string } | null
  const step = nameError || entry?.wizard !== wizard ? 0 : (entry.step ?? 0)
  // The last step checks the amount too: browser Forward reaches it without passing Next.
  const stepValid = [!nameError, !amountError(amount), !amountError(amount)][step]

  // Unwind the step entries first, so Back from the new Kameti does not return into the form.
  useEffect(() => {
    if (!createdId) return
    if (step > 0) navigate(-step)
    else navigate(`/kameti/${createdId}/members`, { replace: true })
  }, [createdId, step, navigate])

  async function create() {
    if (!uid) return
    setSaving(true)
    setError(null)
    const nowIso = new Date().toISOString()
    const profile = await userRepository.getById(uid)
    const nameFor = (member: UserId) => (member === uid ? (profile?.displayName ?? 'Member') : (previous?.memberNames?.[member] ?? 'Member'))
    const pictureOf = (member: UserId) => (member === uid ? profile?.picture : previous?.memberPictures?.[member])
    const kameti: Kameti = {
      id: crypto.randomUUID() as KametiId,
      name: name.trim(),
      managerId: uid,
      amount,
      frequencyValue: 1,
      frequencyUnit: frequency,
      memberCap: cap,
      memberIds: roster,
      memberOrder: roster,
      // The Manager is named even when not a member: members need to know whom to pay.
      memberNames: Object.fromEntries([uid, ...roster].map((member) => [member, nameFor(member)])),
      memberPictures: Object.fromEntries([uid, ...roster].flatMap((member) => (pictureOf(member) ? [[member, pictureOf(member)!]] : []))),
      ...(previous ? { renewedFrom: previous.id } : {}),
      status: 'processing',
      createdAt: nowIso,
      updatedAt: nowIso,
      version: 1,
      schemaVersion: 1,
    }
    try {
      await kametiRepository.saveWithSync(kameti, 'createKameti')
      setCreatedId(kameti.id)
    } catch {
      setError('Not saved. Try again.')
      setSaving(false)
    }
  }

  function next(event?: FormEvent) {
    event?.preventDefault()
    if (!stepValid) return
    if (step < 2) navigate({ search: location.search }, { state: { step: step + 1, wizard } })
    else void create()
  }

  const nameField = (
    // The only field on the wizard's first step.
    // oxlint-disable-next-line jsx-a11y/no-autofocus
    <Input label="Name" placeholder="Gulshan Family" autoFocus maxLength={60} value={name} onChange={(event) => setName(event.target.value)} error={name ? nameError : undefined} />
  )
  const amountField = (
    <AmountPicker
      amount={amount}
      other={otherAmount}
      onChange={(value, other) => {
        setAmount(value)
        setOtherAmount(other)
      }}
    />
  )
  const membersField = <Stepper label="Members" value={cap} min={Math.max(MIN_MEMBER_CAP, roster.length)} max={MAX_MEMBER_CAP} onChange={setMembers} />
  const carried = previous && <p className="text-sm text-ink-muted">Members from last time come with you. You can remove people before you start, including anyone who has deleted their account.</p>
  const frequencyField = (
    <ChoiceGroup
      label="How often"
      options={[
        { value: 'months', label: 'Monthly' },
        { value: 'weeks', label: 'Weekly' },
      ]}
      value={frequency}
      onChange={setFrequency}
    />
  )
  const memberSwitch = <SwitchRow label="I am a member" checked={isMember} onChange={setIsMember} />

  // Desktop (Figma D-05): every field on one card, the payout summary and Create beside it.
  if (desktop) {
    const valid = !nameError && !amountError(amount)
    return (
      <div className="flex min-h-dvh flex-col">
        <DesktopTopBar back="/dashboard" />
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (valid) void create()
          }}
          className="mx-auto grid w-full max-w-[1000px] grid-cols-[1fr_340px] items-start gap-6 px-10 pt-2 pb-10"
        >
          <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-card p-6">
            <h1 className="text-2xl font-extrabold text-ink">Create a Kameti</h1>
            {nameField}
            <Labelled text="Each member pays (Rs)">{amountField}</Labelled>
            <div className="flex items-center justify-between gap-4">
              <p aria-hidden className="text-sm font-semibold text-ink">Members</p>
              {membersField}
            </div>
            <Labelled text="How often">{frequencyField}</Labelled>
            {memberSwitch}
            {carried}
          </section>
          <aside className="sticky top-4 flex flex-col gap-3 rounded-2xl border border-mint-border bg-card p-6">
            <h2 className="text-lg font-bold text-ink">Summary</h2>
            <PayoutSummary members={cap} amount={amount} />
            <p className="text-sm text-ink-muted">{frequency === 'months' ? 'Every month' : 'Every week'} · you can invite members right after.</p>
            {error && <InlineError message={error} />}
            <Button type="submit" loading={saving} disabled={!valid} className="w-full">
              Create Kameti
            </Button>
            <ButtonLink to="/dashboard" variant="ghost" className="w-full">Cancel</ButtonLink>
          </aside>
        </form>
      </div>
    )
  }

  return (
    <Screen
      onBack={() => (step === 0 ? navigate('/dashboard') : navigate(-1))}
      title={<StepDots step={step} />}
      footer={
        <>
          {error && <InlineError message={error} />}
          <Button type="submit" form="create-form" loading={saving} disabled={!stepValid} className="w-full">
            {step < 2 ? 'Next' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="create-form" onSubmit={next} noValidate className="flex flex-col gap-5 pt-4">
        <h1 className="text-2xl font-bold text-ink">{TITLES[step]}</h1>
        {step === 0 && nameField}
        {step === 1 && amountField}
        {step === 2 && (
          <>
            {membersField}
            <PayoutSummary members={cap} amount={amount} />
            {frequencyField}
            {memberSwitch}
            {carried}
          </>
        )}
      </form>
    </Screen>
  )
}

/** Visible caption for the one-page desktop form; the control itself carries the accessible name. */
function Labelled({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p aria-hidden className="text-sm font-semibold text-ink">{text}</p>
      {children}
    </div>
  )
}

function StepDots({ step }: { step: number }) {
  return (
    <span className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of 3`}>
      {[0, 1, 2].map((index) => (
        <span key={index} className={cn('h-2.5 rounded-full bg-primary transition-all', index === step ? 'w-6' : 'w-2.5', index > step && 'bg-mint-border')} />
      ))}
    </span>
  )
}
