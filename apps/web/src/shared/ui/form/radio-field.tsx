'use client';

import { useId } from 'react';

import { Label } from '@/shared/ui/label';
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group';
import { cn } from '@/shared/utils/cn';
import { type BaseFieldProps } from './field';
import type { SelectOption } from './types';

export interface RadioFieldProps extends BaseFieldProps {
  id?: string;
  options: readonly SelectOption[];
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  name?: string;
  orientation?: 'vertical' | 'horizontal';
}

/**
 * A fieldset rather than a label-plus-control, because the group itself needs
 * the accessible name — a screen reader otherwise announces each radio alone.
 */
export function RadioField({
  label,
  hint,
  error,
  id,
  className,
  required,
  disabled,
  options,
  value,
  onChange,
  name,
  orientation = 'vertical',
}: RadioFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <fieldset className={cn('flex flex-col gap-2', className)} disabled={disabled}>
      {label ? (
        <legend className="mb-0.5 text-sm font-medium text-foreground">
          {label}
          {required ? (
            <span aria-hidden className="text-destructive">
              *
            </span>
          ) : null}
        </legend>
      ) : null}

      <RadioGroup
        value={value}
        onValueChange={onChange}
        name={name}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(orientation === 'horizontal' && 'flex flex-wrap gap-4')}
      >
        {options.map((option) => {
          const optionId = `${fieldId}-${option.value}`;
          return (
            <div key={option.value} className="flex items-center gap-2">
              <RadioGroupItem value={option.value} id={optionId} disabled={option.disabled} />
              <Label htmlFor={optionId} className="font-normal">
                {option.label}
              </Label>
            </div>
          );
        })}
      </RadioGroup>

      {error ? (
        <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}
