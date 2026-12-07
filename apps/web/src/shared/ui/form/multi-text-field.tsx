'use client';

import { useId, useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { Field, fieldAria, type BaseFieldProps } from './field';

export interface MultiTextFieldProps extends BaseFieldProps {
  id?: string;
  value?: readonly string[];
  onChange?: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  maxItems?: number;
  inputClassName?: string;
}

/** Enter or comma commits an entry; Backspace on an empty input removes the last. */
export function MultiTextField({
  label,
  hint,
  error,
  id,
  className,
  inputClassName,
  required,
  disabled,
  value = [],
  onChange,
  placeholder,
  maxItems,
}: MultiTextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const [draft, setDraft] = useState('');

  const commit = () => {
    const entry = draft.trim();
    if (!entry) return;
    if (value.includes(entry)) {
      setDraft('');
      return;
    }
    if (maxItems !== undefined && value.length >= maxItems) return;
    onChange?.([...value, entry]);
    setDraft('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      // Enter must not submit the surrounding form mid-entry.
      event.preventDefault();
      commit();
      return;
    }
    if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange?.(value.slice(0, -1));
    }
  };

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
      <div className="flex flex-col gap-2">
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={commit}
          placeholder={placeholder}
          disabled={disabled}
          className={inputClassName}
          {...fieldAria(fieldId, error, hint)}
        />

        {value.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {value.map((entry) => (
              <li key={entry}>
                <Badge variant="secondary" className="gap-1 pr-1">
                  {entry}
                  <button
                    type="button"
                    onClick={() => onChange?.(value.filter((v) => v !== entry))}
                    disabled={disabled}
                    aria-label={`Remove ${entry}`}
                    className="rounded-sm p-0.5 hover:bg-border focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    <X className="size-3" aria-hidden />
                  </button>
                </Badge>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Field>
  );
}
