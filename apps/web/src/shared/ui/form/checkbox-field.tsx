'use client';

import { useId } from 'react';

import { Checkbox } from '@/shared/ui/checkbox';
import { Label } from '@/shared/ui/label';
import { cn } from '@/shared/utils/cn';
import type { BaseFieldProps } from './field';

export interface CheckboxFieldProps extends Omit<BaseFieldProps, 'label'> {
  id?: string;
  label: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  name?: string;
}

/** Label sits beside the control here, so this composes Field's parts directly. */
export function CheckboxField({
  label,
  hint,
  error,
  id,
  className,
  checked,
  onChange,
  disabled,
  name,
}: CheckboxFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center gap-2">
        <Checkbox
          id={fieldId}
          name={name}
          checked={checked}
          onCheckedChange={(v) => onChange?.(v === true)}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
        <Label htmlFor={fieldId}>{label}</Label>
      </div>

      {error ? (
        <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
