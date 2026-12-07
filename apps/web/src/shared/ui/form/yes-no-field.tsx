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

export interface YesNoFieldProps extends BaseFieldProps {
  id?: string;
  /** undefined until the user chooses, so "No" is never recorded by default. */
  value?: boolean;
  onChange?: (value: boolean) => void;
  disabled?: boolean;
  name?: string;
  triggerClassName?: string;
}

/**
 * A yes/no dropdown that exchanges a real boolean, so schemas keep z.boolean()
 * instead of coercing a string.
 *
 * The value stays undefined until chosen. That matters: a default of `false`
 * silently records "No" as an answered question, and you cannot later tell an
 * explicit No from a field nobody touched.
 *
 * The label is passed to SelectValue explicitly so a pre-filled field is not
 * blank in server-rendered HTML — see the note in select-field.tsx.
 */
export function YesNoField({
  label,
  hint,
  error,
  id,
  className,
  triggerClassName,
  required,
  disabled,
  value,
  onChange,
  name,
}: YesNoFieldProps) {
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
      <Select
        value={value === undefined ? undefined : value ? 'yes' : 'no'}
        onValueChange={(next) => onChange?.(next === 'yes')}
        disabled={disabled}
        name={name}
      >
        <SelectTrigger
          id={fieldId}
          className={triggerClassName}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        >
          <SelectValue placeholder="Select…">
            {value === undefined ? undefined : value ? 'Yes' : 'No'}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="yes">Yes</SelectItem>
          <SelectItem value="no">No</SelectItem>
        </SelectContent>
      </Select>
    </Field>
  );
}
