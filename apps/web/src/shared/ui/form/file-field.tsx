'use client';

import { useId } from 'react';

import { Input } from '@/shared/ui/input';
import { Field, fieldAria, type BaseFieldProps } from './field';

export interface FileFieldProps extends BaseFieldProps {
  id?: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  name?: string;
  onFiles?: (files: File[]) => void;
  inputClassName?: string;
}

export function FileField({
  label,
  hint,
  error,
  id,
  className,
  inputClassName,
  required,
  disabled,
  accept,
  multiple,
  name,
  onFiles,
}: FileFieldProps) {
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
      <Input
        type="file"
        name={name}
        accept={accept}
        multiple={multiple}
        required={required}
        disabled={disabled}
        className={inputClassName}
        onChange={(event) => onFiles?.(Array.from(event.target.files ?? []))}
        {...fieldAria(fieldId, error, hint)}
      />
    </Field>
  );
}
