import { useId, type ComponentProps } from 'react';

import { Textarea } from '@/shared/ui/textarea';
import { Field, fieldAria, type BaseFieldProps } from './field';

export interface TextareaFieldProps
  extends Omit<ComponentProps<'textarea'>, 'className'>,
    BaseFieldProps {
  inputClassName?: string;
  ref?: React.Ref<HTMLTextAreaElement>;
}

export function TextareaField({
  label,
  hint,
  error,
  id,
  className,
  inputClassName,
  required,
  disabled,
  ...props
}: TextareaFieldProps) {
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
      <Textarea
        className={inputClassName}
        required={required}
        disabled={disabled}
        {...fieldAria(fieldId, error, hint)}
        {...props}
      />
    </Field>
  );
}
