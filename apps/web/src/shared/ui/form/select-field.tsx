'use client';

import { useId } from 'react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Field, type BaseFieldProps } from './field';
import type { SelectOption } from './types';

export interface SelectFieldProps extends BaseFieldProps {
  id?: string;
  options: readonly SelectOption[];
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  name?: string;
  /** Sizes the trigger; `className` sizes the Field wrapper. */
  triggerClassName?: string;
}

/**
 * Radix Select exchanges a value through onValueChange, not a DOM event, so
 * react-hook-form must drive this through a Controller rather than register().
 *
 * SelectValue normally resolves its label from the matching SelectItem, but
 * those live in a portal that is not mounted until the menu opens — so a
 * pre-filled select server-renders BLANK. Since we already hold `options`, we
 * resolve the label here and hand it to SelectValue as a child, which Radix
 * renders verbatim.
 */
export function SelectField({
  label,
  hint,
  error,
  id,
  className,
  triggerClassName,
  required,
  disabled,
  options,
  value,
  onChange,
  placeholder = 'Select…',
  name,
}: SelectFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const selected = options.find((option) => option.value === value);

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
      <Select value={value} onValueChange={onChange} disabled={disabled} name={name}>
        <SelectTrigger
          id={fieldId}
          className={triggerClassName}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        >
          <SelectValue placeholder={placeholder}>{selected?.label}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
