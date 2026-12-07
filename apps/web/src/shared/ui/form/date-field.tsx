'use client';

import { useId } from 'react';

import { Input } from '@/shared/ui/input';
import { Field, fieldAria, type BaseFieldProps } from './field';

export interface DateFieldProps extends BaseFieldProps {
  id?: string;
  /** Always a YYYY-MM-DD string — never a Date. See the note below. */
  value?: string;
  onChange?: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  name?: string;
  inputClassName?: string;
}

/**
 * Dates are exchanged as YYYY-MM-DD strings in LOCAL time.
 *
 * `new Date('2026-12-07')` parses as UTC midnight and `toISOString()` converts
 * back to UTC, so both shift the day in a positive UTC offset — a build
 * recorded on the 7th in Lagos becomes the 6th. `todayLocal()` below formats
 * via en-CA, which yields YYYY-MM-DD in the user's own timezone.
 */
export function DateField({
  label,
  hint,
  error,
  id,
  className,
  inputClassName,
  required,
  disabled,
  value,
  onChange,
  min,
  max,
  name,
}: DateFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <Field
      id={fieldId}
      label={label}
      hint={hint}
      error={error}
      required={required}
      disabled={disabled}
      className={className}
    >
      <Input
        type="date"
        name={name}
        value={value ?? ''}
        onChange={(event) => onChange?.(event.target.value)}
        min={min}
        max={max}
        required={required}
        disabled={disabled}
        className={inputClassName}
        {...fieldAria(fieldId, error, hint)}
      />
    </Field>
  );
}

/** Today as YYYY-MM-DD in the user's timezone. */
export function todayLocal(): string {
  return new Date().toLocaleDateString('en-CA');
}

/** Formats a Date or ISO string as YYYY-MM-DD in the user's timezone. */
export function toLocalDateString(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toLocaleDateString('en-CA');
}
