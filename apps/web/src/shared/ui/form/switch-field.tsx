'use client';

import { useId } from 'react';

import { Label } from '@/shared/ui/label';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/cn';
import type { BaseFieldProps } from './field';

export interface SwitchFieldProps extends Omit<BaseFieldProps, 'label'> {
  id?: string;
  label: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  name?: string;
}

export function SwitchField({
  label,
  hint,
  error,
  id,
  className,
  checked,
  onChange,
  disabled,
  name,
}: SwitchFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={fieldId}>{label}</Label>
        <Switch
          id={fieldId}
          name={name}
          checked={checked}
          onCheckedChange={onChange}
          disabled={disabled}
          aria-describedby={describedBy}
        />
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
