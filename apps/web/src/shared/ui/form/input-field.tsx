import { useId } from 'react';

import { Input } from '@/shared/ui/input';
import { Field, fieldAria, type BaseFieldProps } from './field';

import type { ComponentProps } from 'react';

export interface InputFieldProps
  extends Omit<ComponentProps<'input'>, 'className'>,
    BaseFieldProps {
  inputClassName?: string;
  ref?: React.Ref<HTMLInputElement>;
}

export function InputField({
  label,
  hint,
  error,
  id,
  className,
  inputClassName,
  required,
  disabled,
  ...props
}: InputFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <Field
      id={inputId}
      label={label}
      hint={hint}
      error={error}
      required={required}
      disabled={disabled}
      className={className}
    >
      <Input
        className={inputClassName}
        required={required}
        disabled={disabled}
        {...fieldAria(inputId, error, hint)}
        {...props}
      />
    </Field>
  );
}
