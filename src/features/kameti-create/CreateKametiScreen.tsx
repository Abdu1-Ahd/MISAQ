import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, ButtonLink, ChoiceGroup, CurrencyInput, InlineError, Input, Stepper, SwitchRow } from '../../components'
import { Circle } from '../../components/circle/Circle'
import { Roll } from '../../components/ui/Roll'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { Seat } from '../../components/circle/Seat'
import { EmptyCircle } from '../../components/circle/states'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { userRepository } from '../../core/repository/userRepository'
import { MAX_MEMBER_CAP, MIN_MEMBER_CAP } from '../../core/config/constants'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { todayInPakistan } from '../../core/dates/dateUtils'
import { useAuthStore } from '../auth/authStore'
import { longDay } from '../dashboard/homeModel'
import { cn } from '../../utils/cn'
import { AmountPicker, PRESET_AMOUNTS, amountError } from './KametiFields'
import { isDay, karachiMidnight, runningDates, shareOf } from './runningModel'
import type { FrequencyUnit, Kameti } from '../../types/kameti'
import type { KametiId, UserId } from '../../types/common'
import type { UserProfile } from '../../types/user'

const year = new Intl.DateTimeFormat('en-GB', { year: 'numeric', timeZone: 'Asia/Karachi' })

/** Add a Kameti (Figma C1 to C3, A2, A3, W4): new, or already running on paper. `?from=<id>` repeats an archived one. */
export default function CreateKametiScreen() {
  const uid = useAuthStore((state) => state.uid) as UserId | null
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const [params] = useSearchParams()
  const location = useLocation()
  const [createdId, setCreatedId] = useState<KametiId>()
  const [profile, setProfile] = useState<UserProfile>()
  const [running, setRunning] = useState(false)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState(10000)
  const [otherAmount, setOtherAmount] = useState(false)
  const [pot, setPot] = useState(100000)
  const [members, setMembers] = useState(10)
  const [frequency, setFrequency] = useState<FrequencyUnit>('months')
  const [isMember, setIsMember] = useState(true)
  const [day, setDay] = useState(todayInPakistan)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** The finished Kameti being renewed: its people come along (PRD F-37). */
  const [previous, setPrevious] = useState<Kameti>()

  useEffect(() => {
    if (uid) void userRepository.getById(uid).then(setProfile)
  }, [uid])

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

  const share = shareOf(pot, cap)
  const dates = runningDates(day, cap, frequency)
  const each = running ? share.share : amount
  const unit = frequency === 'months' ? 'month' : 'week'

  const nameError = name.trim().length < 2 ? 'Enter a name (at least 2 letters).' : name.trim().length > 60 ? 'Keep the name under 60 letters.' : undefined
  const moneyError = running ? share.error : amountError(amount)
  // Each step is a history entry, so the phone's Back button goes back one step.
  // The browser keeps those entries across a reload, which empties the fields: only this form's own entries count.
  const [wizard] = useState(() => crypto.randomUUID())
  const entry = location.state as { step?: number; wizard?: string } | null
  const step = nameError || entry?.wizard !== wizard ? 0 : (entry.step ?? 0)
  // Every step checks what came before: browser Forward reaches it without passing Next.
  const valid = !nameError && !moneyError && (!running || !dates.error)
  const stepValid = [!nameError, !moneyError, valid][step]

  // Unwind the step entries first, so Back from the new Kameti does not return into the form.
  useEffect(() => {
    if (!createdId) return
    if (step > 0) navigate(-step)
    else navigate(`/kameti/${createdId}/members`, { replace: true, state: { ready: true } })
  }, [createdId, step, navigate])

  async function create() {
    if (!uid) return
    setSaving(true)
    setError(null)
    const nowIso = new Date().toISOString()
    const nameFor = (member: UserId) => (member === uid ? (profile?.displayName ?? 'Member') : (previous?.memberNames?.[member] ?? 'Member'))
    const pictureOf = (member: UserId) => (member === uid ? profile?.picture : previous?.memberPictures?.[member])
    const kameti: Kameti = {
      id: crypto.randomUUID() as KametiId,
      name: name.trim(),
      managerId: uid,
      amount: each,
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
      // The first turn date follows as an edit: it marks a Kameti that is already running.
      if (running) await kametiRepository.saveWithSync({ ...kameti, firstTurnDate: karachiMidnight(day), version: 2 }, 'updateKameti')
      setCreatedId(kameti.id)
    } catch {
      setError('Not saved. Try again.')
      setSaving(false)
    }
  }

  const last = desktop || step === 2
  function next(event: FormEvent) {
    event.preventDefault()
    if (desktop ? !valid : !stepValid) return
    if (last) void create()
    else navigate({ search: location.search }, { state: { step: step + 1, wizard } })
  }

  const tiles = !previous && (
    <div role="radiogroup" aria-label="New or running" className="isolate flex gap-2">
      {[
        { value: false, title: 'New', line: 'Not started' },
        { value: true, title: 'Running', line: 'Already started' },
      ].map((tile) => (
        <button
          key={tile.title}
          type="button"
          role="radio"
          aria-checked={running === tile.value}
          onClick={() => setRunning(tile.value)}
          className={cn('relative flex min-h-18 flex-1 flex-col items-center justify-center rounded-2xl px-2 transition-colors duration-[400ms]', running === tile.value ? 'text-on-primary' : 'text-ink before:absolute before:inset-0 before:-z-20 before:rounded-[inherit] before:bg-mint-subtle')}
        >
          {running === tile.value && <span data-thumb="kind" aria-hidden className="absolute inset-0 -z-10 rounded-[inherit] bg-primary" />}
          <span className="text-base font-bold">{tile.title}</span>
          <span className="text-base">{tile.line}</span>
        </button>
      ))}
    </div>
  )
  const nameField = (
    // The only field on the form's first step.
    // oxlint-disable-next-line jsx-a11y/no-autofocus
    <Input label="Name" placeholder="Gulshan Family" autoFocus maxLength={60} value={name} onChange={(event) => setName(event.target.value)} error={name ? nameError : undefined} />
  )
  const amountField = running ? (
    <CurrencyInput label="Total pot" value={pot || ''} onChange={(event) => setPot(Number(event.target.value))} error={pot ? share.error : undefined} />
  ) : (
    <AmountPicker
      amount={amount}
      other={otherAmount}
      onChange={(value, other) => {
        setAmount(value)
        setOtherAmount(other)
      }}
    />
  )
  const membersField = (
    <div className="flex items-center justify-between gap-4">
      <p aria-hidden className="text-base font-semibold">Members</p>
      <Stepper label="Members" value={cap} min={Math.max(MIN_MEMBER_CAP, roster.length)} max={MAX_MEMBER_CAP} onChange={setMembers} />
    </div>
  )
  const scheduleFields = (
    <>
      <ChoiceGroup
        label="How often"
        options={[
          { value: 'months', label: 'Monthly' },
          { value: 'weeks', label: 'Weekly' },
        ]}
        value={frequency}
        onChange={setFrequency}
      />
      <SwitchRow label="I am a member" checked={isMember} onChange={setIsMember} />
    </>
  )
  const dateFields = (
    <>
      <Input label="First turn date" type="date" max={todayInPakistan()} defaultValue={day} onChange={(event) => isDay(event.target.value) && setDay(event.target.value)} error={dates.error} />
      {!dates.error && (
        <p className="text-base text-ink-muted">
          <Roll>{`Last turn: ${longDay.format(new Date(dates.last))} ${year.format(new Date(dates.last))}`}</Roll>
        </p>
      )}
    </>
  )
  const carried = previous && <p className="text-base text-ink-muted">Members from last time come with you. You can remove people before you start, including anyone who has deleted their account.</p>

  // The middle of the circle says what the answers so far add up to.
  const view = desktop ? (running ? 2 : 3) : step === 0 ? 0 : step === 1 ? 1 : running ? 2 : 3
  const middle: [string, string] | undefined =
    view === 0
      ? undefined
      : view === 1
        ? running
          ? [formatCurrency(each), `each member pays each ${unit}`]
          : [formatCurrency(each), 'each turn']
        : view === 2
          ? [dates.error ? `– of ${cap}` : `${dates.done} of ${cap}`, `${unit}s done`]
          : [formatCurrency(each * cap), 'goes to one person each turn']
  const me = <Seat state="member" size={60} picture={profile?.picture} name={profile?.displayName} />
  const circle: ReactNode = middle ? (
    <Circle wide={desktop} className="[--orbit-h:11rem]" seats={Array.from({ length: cap - (isMember ? 1 : 0) }, (_, index) => ({ id: `seat-${(index + step) % cap}`, state: 'open' as const }))}>
      <p className="text-[min(2.25rem,10vw)] leading-tight font-extrabold lg:text-4xl"><Roll id="create:big">{middle[0]}</Roll></p>
      <p className="max-w-44 text-base leading-snug"><Roll id="create:small">{middle[1]}</Roll></p>
    </Circle>
  ) : (
    <EmptyCircle />
  )

  const titles = ['Add a Kameti', running ? 'Pot and members' : 'Each member pays', running ? 'When does it run?' : 'How many members?']
  const buttons = (
    <div className="flex w-full flex-col gap-2">
      {error && <InlineError message={error} />}
      <Button type="submit" form="create-form" loading={saving} disabled={desktop ? !valid : !stepValid} className="w-full">
        {last ? 'Create' : 'Next'}
      </Button>
      {desktop && (
        <ButtonLink to="/dashboard" variant="ghost" className="w-full">
          Cancel
        </ButtonLink>
      )}
    </div>
  )

  return (
    <CircleScreen
      scope="new"
      title={desktop ? undefined : titles[step]}
      subtitle={desktop ? undefined : `Step ${step + 1} of ${running ? 6 : 3}`}
      back={step === 0 ? '/dashboard' : undefined}
      onBack={() => navigate(-1)}
      circle={circle}
      // The longer steps have tall sheets: keep the circle clear of the title.
      circleClassName={middle ? 'min-h-88' : undefined}
      socket={
        <span className="flex flex-col items-center text-ink">
          {isMember ? me : <span className="size-15 rounded-full border-3 border-dashed border-primary bg-primary-tint" />}
          {isMember && <span className="text-sm font-bold">You</span>}
        </span>
      }
      footer={!desktop && buttons}
    >
      <form data-flow id="create-form" onSubmit={next} noValidate className="flex flex-col gap-3">
        {desktop ? (
          <>
            <div>
              <h1 className="text-2xl font-extrabold">Add a Kameti</h1>
              {!previous && <p className="text-base text-ink-muted">New, or one already running?</p>}
            </div>
            {tiles}
            {nameField}
            {!running && <p aria-hidden className="text-base font-semibold">Each member pays (Rs)</p>}
            {amountField}
            {membersField}
            {scheduleFields}
            {running && dateFields}
            {carried}
          </>
        ) : (
          <>
            {step === 0 && tiles}
            {step === 0 && nameField}
            {step === 1 && amountField}
            {step === 1 && running && membersField}
            {step === 1 && running && scheduleFields}
            {step === 2 && !running && membersField}
            {step === 2 && !running && scheduleFields}
            {step === 2 && running && dateFields}
            {step === 2 && carried}
          </>
        )}
      </form>
      {desktop && buttons}
    </CircleScreen>
  )
}
