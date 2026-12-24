import { ChoiceGroup, CurrencyInput, RupeeAmount } from '../../components'

export const PRESET_AMOUNTS = [5000, 10000, 20000]
const OTHER = -1

export function amountError(amount: number): string | undefined {
  return Number.isInteger(amount) && amount >= 100 && amount <= 10_000_000 ? undefined : 'Enter an amount between Rs 100 and Rs 1,00,00,000.'
}

/** Amount chips + "Other" free entry (S-04b, S-16). `other` tracks whether the free field is open. */
export function AmountPicker({ amount, other, onChange, disabled }: { amount: number; other: boolean; onChange: (amount: number, other: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <ChoiceGroup
        label="Amount each member pays"
        size="sm"
        disabled={disabled}
        options={[...PRESET_AMOUNTS.map((value) => ({ value, label: value.toLocaleString('en-IN') })), { value: OTHER, label: 'Other' }]}
        value={other ? OTHER : amount}
        onChange={(value) => (value === OTHER ? onChange(amount, true) : onChange(value, false))}
      />
      {other ? (
        <CurrencyInput
          label="Amount"
          // Appears only after tapping Other, to type into.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          disabled={disabled}
          value={amount || ''}
          onChange={(event) => onChange(Number(event.target.value), true)}
          error={amount ? amountError(amount) : undefined}
        />
      ) : (
        <p className="text-sm text-ink-muted">Pick an amount, or tap Other to type your own.</p>
      )}
    </div>
  )
}

/** "Each turn, the winner gets Rs X" summary card (S-04c). */
export function PayoutSummary({ members, amount }: { members: number; amount: number }) {
  return (
    <div className="rounded-2xl bg-mint-subtle p-4" aria-live="polite">
      <p className="text-sm text-ink-muted">Each turn, the winner gets</p>
      <RupeeAmount amount={members * amount} size="lg" className="text-primary" />
      <p className="text-sm text-ink-muted">
        {members} members × <span className="tnum">Rs {amount.toLocaleString('en-IN')}</span>
      </p>
    </div>
  )
}
