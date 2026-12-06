import { forwardRef, useId } from 'react';

import { Input, type InputProps } from '@/shared/ui/Input';

import { Field, fieldAria } from './Field';

export interface InputFieldProps extends InputProps {
  label?: string;
  hint?: string;
  error?: string;
  /** Sizing for the control itself; `className` styles the Field wrapper. */
  inputClassName?: string;
  className?: string;
}

export const InputField = forwardRef<HTMLInputElement, InputFieldProps>(
  function InputField(
    { label, hint, error, id, className, inputClassName, required, ...props },
    ref,
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
      <Field
        id={inputId}
        label={label}
        hint={hint}
        error={error}
        required={required}
        className={className}
      >
        <Input
          ref={ref}
          className={inputClassName}
          required={required}
          {...fieldAria(inputId, error, hint)}
          {...props}
        />
      </Field>
    );
  },
);
