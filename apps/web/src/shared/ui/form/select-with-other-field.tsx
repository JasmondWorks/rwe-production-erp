'use client';

import { useId } from 'react';

import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Field, type BaseFieldProps } from './field';
import type { SelectOption } from './types';

export const OTHER_VALUE = 'OTHER';

export interface SelectWithOtherFieldProps extends BaseFieldProps {
  id?: string;
  options: readonly SelectOption[];
  value?: string;
  onChange?: (value: string) => void;
  otherValue?: string;
  onOtherChange?: (value: string) => void;
  otherLabel?: string;
  otherPlaceholder?: string;
  otherError?: string;
  placeholder?: string;
  disabled?: boolean;
  triggerClassName?: string;
}

/**
 * Reveals a text input when "Other" is picked, and CLEARS it when the user
 * switches back to a listed option.
 *
 * That clearing is the whole point: without it a stale "Other" note travels
 * alongside a listed selection and nobody notices until the data is read back.
 */
export function SelectWithOtherField({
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
  otherValue,
  onOtherChange,
  otherLabel = 'Please specify',
  otherPlaceholder,
  otherError,
  placeholder = 'Select…',
}: SelectWithOtherFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const otherId = `${fieldId}-other`;
  const showOther = value === OTHER_VALUE;
  const selected =
    value === OTHER_VALUE
      ? { label: 'Other' }
      : options.find((option) => option.value === value);

  const handleChange = (next: string) => {
    if (next !== OTHER_VALUE && otherValue) onOtherChange?.('');
    onChange?.(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <Field
        id={fieldId}
        label={label}
        hint={hint}
        error={error}
        required={required}
        disabled={disabled}
        className={className}
      >
        <Select value={value} onValueChange={handleChange} disabled={disabled}>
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
            <SelectItem value={OTHER_VALUE}>Other</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      {showOther ? (
        <Field id={otherId} label={otherLabel} error={otherError} required>
          <Input
            id={otherId}
            value={otherValue ?? ''}
            onChange={(event) => onOtherChange?.(event.target.value)}
            placeholder={otherPlaceholder}
            disabled={disabled}
            aria-invalid={otherError ? true : undefined}
            aria-describedby={otherError ? `${otherId}-error` : undefined}
          />
        </Field>
      ) : null}
    </div>
  );
}
