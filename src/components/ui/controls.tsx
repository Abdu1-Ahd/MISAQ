import { Minus, Plus } from 'lucide-react'
import { cn } from '../../utils/cn'
import { Roll } from './Roll'

/** Pill radio group: Monthly | Weekly, amount chips (Figma "Segmented" / "Chip"). */
export function ChoiceGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled,
  size = 'lg',
}: {
  label: string
  options: { value: T; label: string }[]
  value: T | undefined
  onChange: (value: T) => void
  disabled?: boolean
  size?: 'sm' | 'lg'
}) {
  return (
    <div role="radiogroup" aria-label={label} className="isolate flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              'touch-target relative rounded-field border-[1.5px] font-semibold whitespace-nowrap transition-colors duration-[400ms] disabled:opacity-50',
              size === 'lg' ? 'flex-1 px-4 text-base' : 'flex-1 px-2 text-base',
              selected ? 'border-primary text-on-primary' : 'border-border-subtle text-ink before:absolute before:inset-0 before:-z-20 before:rounded-[inherit] before:bg-card',
            )}
          >
            {selected && <span data-thumb={label} aria-hidden className="absolute -inset-[1.5px] -z-10 rounded-[inherit] bg-primary" />}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/** Labelled on/off switch card ("I am a member"). */
export function SwitchRow({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-card px-4">
      <span className="text-base font-medium text-ink">{label}</span>
      <input type="checkbox" role="switch" aria-checked={checked} className="peer sr-only" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span
        aria-hidden
        className="relative h-7 w-12 rounded-full bg-border-cool transition-colors peer-checked:bg-primary peer-focus-visible:outline-3 peer-focus-visible:outline-focus-ring after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
      />
    </label>
  )
}

/** − value + stepper for member count. */
export function Stepper({ label, value, min, max, onChange, disabled }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void; disabled?: boolean }) {
  const button = 'touch-target inline-flex items-center justify-center rounded-full border border-mint-border bg-mint-subtle text-primary transition-all active:scale-90 disabled:opacity-40'
  return (
    <div className="flex items-center justify-center gap-6" role="group" aria-label={label}>
      <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} className={button} disabled={disabled || value <= min} onClick={() => onChange(value - 1)}>
        <Minus className="size-5" />
      </button>
      <output aria-live="polite" className="tnum min-w-10 text-center text-2xl font-bold text-ink">
        <Roll>{value}</Roll>
      </output>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} className={button} disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>
        <Plus className="size-5" />
      </button>
    </div>
  )
}
