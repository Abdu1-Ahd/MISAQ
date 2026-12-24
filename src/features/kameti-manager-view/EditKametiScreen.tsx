import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { X } from 'lucide-react'
import { Button, ChoiceGroup, InlineError, Input, Screen, Stepper, SwitchRow, usePane, useToast } from '../../components'
import { ManagerTabs } from './managerPane'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { periodRepository } from '../../core/repository/periodRepository'
import { MAX_MEMBER_CAP, MIN_MEMBER_CAP } from '../../core/config/constants'
import { gate } from '../kameti-shared/gate'
import { useKameti } from '../kameti-shared/useKameti'
import { AmountPicker, PRESET_AMOUNTS, amountError } from '../kameti-create/KametiFields'
import type { FrequencyUnit, Kameti } from '../../types/kameti'
import type { UserId } from '../../types/common'

type Form = { name: string; amount: number; other: boolean; members: number; frequency: FrequencyUnit; isMember: boolean }
const formOf = (kameti: Kameti): Form => ({
  name: kameti.name,
  amount: kameti.amount,
  other: !PRESET_AMOUNTS.includes(kameti.amount),
  members: kameti.memberCap,
  frequency: kameti.frequencyUnit,
  isMember: kameti.memberIds.includes(kameti.managerId),
})

/** S-16 Edit details. Members, schedule and own membership lock once the Kameti starts. */
export default function EditKametiScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const navigate = useNavigate()
  const showToast = useToast()
  const pane = usePane()
  const [form, setForm] = useState<Form>()
  const [opened, setOpened] = useState<Form>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const kameti = data.detail?.kameti
  useEffect(() => {
    if (kameti && !form) {
      setForm(formOf(kameti))
      setOpened(formOf(kameti))
    }
  }, [kameti, form])

  const blocked = gate(data, true)
  if (blocked) return blocked
  if (!kameti || !form || !opened) return null

  const locked = kameti.status !== 'processing'
  const back = locked ? `/kameti/${kameti.id}/manager` : `/kameti/${kameti.id}/members`
  const nameError = form.name.trim().length < 2 ? 'Enter a name (at least 2 letters).' : undefined
  const manager = kameti.managerId as UserId
  const withManager = (list: UserId[], isMember = form.isMember) => (isMember ? (list.includes(manager) ? list : [manager, ...list]) : list.filter((member) => member !== manager))
  // Joining a full lobby as the Manager needs one more spot, or the Rules reject the save.
  const roster = locked ? kameti.memberOrder.length : withManager(kameti.memberOrder).length
  const members = locked ? form.members : Math.max(form.members, roster)
  const valid = !nameError && !amountError(form.amount) && members <= MAX_MEMBER_CAP
  const update = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!kameti || !form || !opened || !valid) return
    setSaving(true)
    setError(null)
    // The Kameti may have changed since the form opened: send only the fields the user changed.
    const latest = formOf(kameti)
    const pick = <K extends keyof Form>(key: K) => (form[key] === opened[key] ? latest[key] : form[key])
    const isMember = pick('isMember')
    const names = { ...kameti.memberNames, [manager]: data.detail?.users[manager]?.displayName ?? kameti.memberNames?.[manager] ?? 'Member' }
    const membershipChanged = !locked && (isMember !== kameti.memberIds.includes(manager) || names[manager] !== kameti.memberNames?.[manager])
    try {
      // Record any turn that has started at the old amount before the new one is saved.
      await periodRepository.ensurePeriods(kameti, new Date())
      await kametiRepository.saveWithSync({
        ...kameti,
        name: pick('name').trim(),
        amount: pick('amount'),
        memberNames: names,
        ...(locked ? {} : { memberCap: Math.max(pick('members'), withManager(kameti.memberOrder, isMember).length), frequencyUnit: pick('frequency'), memberIds: withManager(kameti.memberIds, isMember), memberOrder: withManager(kameti.memberOrder, isMember) }),
        updatedAt: new Date().toISOString(),
        version: kameti.version + 1,
      }, 'updateKameti', membershipChanged ? { [manager]: isMember ? names[manager]! : null } : undefined)
      showToast({ message: 'Saved', tone: 'success' })
      navigate(back)
    } catch {
      setError('Not saved. Try again.')
      setSaving(false)
    }
  }

  return (
    <Screen
      title={pane ? kameti.name : 'Edit'}
      back={back}
      tabs={<ManagerTabs kameti={kameti} />}
      backIcon={<X className="size-6" />}
      footer={
        <>
          {error && <InlineError message={error} />}
          <Button type="submit" form="edit-form" loading={saving} disabled={!valid} className="w-full">
            Save
          </Button>
        </>
      }
    >
      <form id="edit-form" onSubmit={save} noValidate className="flex flex-col gap-5">
        <Input label="Name" maxLength={60} value={form.name} onChange={(event) => update({ name: event.target.value })} error={nameError} />
        <AmountPicker amount={form.amount} other={form.other} onChange={(amount, other) => update({ amount, other })} />
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-ink">Members</p>
          <Stepper
            label="Members"
            value={members}
            min={Math.max(MIN_MEMBER_CAP, roster)}
            max={MAX_MEMBER_CAP}
            disabled={locked}
            onChange={(members) => update({ members })}
          />
        </div>
        <ChoiceGroup
          label="How often"
          disabled={locked}
          options={[
            { value: 'months', label: 'Monthly' },
            { value: 'weeks', label: 'Weekly' },
          ]}
          value={form.frequency}
          onChange={(frequency) => update({ frequency })}
        />
        <SwitchRow label="I am a member" checked={form.isMember} disabled={locked} onChange={(isMember) => update({ isMember })} />
        {locked && <p className="text-sm text-ink-muted">Members and schedule are fixed once the Kameti has started.</p>}
      </form>
    </Screen>
  )
}
