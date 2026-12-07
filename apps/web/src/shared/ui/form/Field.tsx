import { type ReactNode } from 'react';

import { Label } from '@/shared/ui/label';
import { cn } from '@/shared/utils/cn';

export interface FieldProps {
  id: string;
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  /** Styles the wrapper. Use inputClassName/triggerClassName for the control. */
  className?: string;
  children: ReactNode;
}

/**
 * Owns label, hint, error and vertical rhythm. Every typed field composes this,
 * so spacing and error styling are defined exactly once.
 */
export function Field({
  id,
  label,
  hint,
  error,
  required,
  disabled,
  className,
  children,
}: FieldProps) {
  return (
    <div
      data-slot="field"
      data-disabled={disabled || undefined}
      className={cn('group/field flex flex-col gap-1.5', className)}
    >
      {label ? (
        <Label htmlFor={id}>
          {label}
          {required ? (
            <span aria-hidden className="text-destructive">
              *
            </span>
          ) : null}
        </Label>
      ) : null}

      {children}

      {/*
        Error replaces hint rather than stacking: two messages at once reads as
        noise, and the error is always the more urgent of the two.
      */}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** The aria wiring every control needs, derived from one id. */
export function fieldAria(id: string, error?: string, hint?: string) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  } as const;
}

/** Props every typed field accepts on top of its control's own. */
export interface BaseFieldProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
}
