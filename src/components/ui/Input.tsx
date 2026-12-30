import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: string
  error?: string
  hintClassName?: string
  /** Fixed text inside the field, before what is typed ("+92"). */
  prefix?: string
  /** A control inside the field, at the end ("Show"). */
  trailing?: ReactNode
}

const inputClasses =
  'touch-target w-full rounded-field border border-outline-variant bg-surface px-3 text-base text-on-surface focus:ring-2 focus:ring-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 transition-shadow'

export function Input({ label, hint, error, hintClassName, prefix, trailing, className, id, ...rest }: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
  return (
    <div data-flow className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-base font-semibold text-on-surface">
        {label}
      </label>
      {prefix || trailing ? (
        <div className={cn('flex touch-target items-center gap-2 rounded-field border border-outline-variant bg-surface px-3 transition-shadow focus-within:ring-2 focus-within:ring-primary', error && 'border-red-600 focus-within:ring-red-600')}>
          {prefix && <span className="text-base font-semibold text-on-surface">{prefix}</span>}
          <input id={inputId} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={cn('min-h-12 w-full min-w-0 bg-transparent text-base text-on-surface focus:outline-none', className)} {...rest} />
          {trailing}
        </div>
      ) : (
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(inputClasses, error && 'border-red-600 focus:ring-red-600', className)}
          {...rest}
        />
      )}
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="animate-rise text-sm font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className={cn('text-sm text-on-surface-variant', hintClassName)}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export interface CurrencyInputProps extends Omit<InputProps, 'type' | 'inputMode'> {
  /** Fixed PKR — no decimals per PRD (binary paid/pending, whole rupees). */
  currencyLabel?: string
}

/** Rupee entry: fixed "Rs." prefix in muted slate, tabular numerals (DESIGN.md Input Fields). */
export function CurrencyInput({ label, hint, error, currencyLabel = 'Rs.', className, id, ...rest }: CurrencyInputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
  return (
    <div data-flow className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-base font-semibold text-on-surface">
        {label}
      </label>
      <div
        className={cn(
          'flex touch-target items-center gap-2 rounded-field border border-outline-variant bg-surface px-3 focus-within:ring-2 focus-within:ring-primary transition-shadow',
          error && 'border-red-600 focus-within:ring-red-600',
        )}
      >
        <span className="text-sm font-medium text-on-surface-variant">{currencyLabel}</span>
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn('tnum h-full w-full bg-transparent text-lg font-bold text-on-surface focus:outline-none', className)}
          {...rest}
        />
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="animate-rise text-sm font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-sm text-on-surface-variant">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
