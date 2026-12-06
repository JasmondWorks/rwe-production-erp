import { type SelectHTMLAttributes, forwardRef, useId } from 'react';

import { cn } from '@/shared/utils/cn';

import { Field, fieldAria } from './Field';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label?: string;
  hint?: string;
  error?: string;
  options: readonly SelectOption[];
  placeholder?: string;
  triggerClassName?: string;
  className?: string;
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(
  function SelectField(
    {
      label,
      hint,
      error,
      options,
      placeholder,
      id,
      className,
      triggerClassName,
      required,
      ...props
    },
    ref,
  ) {
    const generatedId = useId();
    const selectId = id ?? generatedId;

    return (
      <Field
        id={selectId}
        label={label}
        hint={hint}
        error={error}
        required={required}
        className={className}
      >
        <select
          ref={ref}
          required={required}
          className={cn(
            'h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground',
            'focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            'disabled:cursor-not-allowed disabled:opacity-50',
            'aria-invalid:border-destructive',
            triggerClassName,
          )}
          {...fieldAria(selectId, error, hint)}
          {...props}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
    );
  },
);
