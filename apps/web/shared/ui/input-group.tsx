"use client";

import * as React from "react";
import { Check, X } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import { Input, type InputProps } from "./input";
import { Label } from "./label";

/**
 * THE form field entry point. Owns label, error, helpText and the
 * password-strength checklist.
 *
 * Features use InputGroup; bare `Input` is rare. Never hand-roll
 * Label + control + error paragraph — that duplicated triple is what this
 * component exists to delete.
 */

export interface InputGroupProps extends InputProps {
  error?: string;
  helpText?: string;
  /**
   * Sizing for the CONTROL. `className` styles the outer wrapper, so without
   * this a caller cannot set a width on the input itself and would reach for a
   * wrapper div with the wrong semantics.
   */
  inputClassName?: string;
  /** Escape hatch: render a bespoke control inside the label/error frame. */
  children?: React.ReactNode;
  isPasswordValidationEnabled?: boolean;
  /** With isPasswordValidationEnabled, swaps the checklist for "Passwords match". */
  matchValue?: string;
}

const PASSWORD_RULES: { label: string; test: (value: string) => boolean }[] = [
  { label: "At least 8 characters", test: (v) => v.length >= 8 },
  { label: "An uppercase letter", test: (v) => /[A-Z]/.test(v) },
  { label: "A lowercase letter", test: (v) => /[a-z]/.test(v) },
  { label: "A number", test: (v) => /\d/.test(v) },
  { label: "A symbol", test: (v) => /[^A-Za-z0-9]/.test(v) },
];

function Rule({ met, label }: { met: boolean; label: string }) {
  return (
    <li className={cn("flex items-center gap-1.5", met ? "text-accent" : "text-text-3")}>
      {met ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
      {label}
    </li>
  );
}

export const InputGroup = React.forwardRef<HTMLInputElement, InputGroupProps>(
  function InputGroup(
    {
      error,
      helpText,
      children,
      isPasswordValidationEnabled,
      matchValue,
      className,
      inputClassName,
      label,
      type = "text",
      id,
      onChange,
      ...props
    },
    ref,
  ) {
    const generatedId = React.useId();
    const fieldId = id ?? generatedId;
    const describedBy = error
      ? `${fieldId}-error`
      : helpText
        ? `${fieldId}-help`
        : undefined;

    // Mirrored only to drive the live checklist; the form still owns the value.
    const [passwordValue, setPasswordValue] = React.useState("");

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (isPasswordValidationEnabled) setPasswordValue(event.target.value ?? "");
      onChange?.(event);
    };

    const errorNode = error ? (
      <p id={`${fieldId}-error`} role="alert" className="text-caption text-destructive">
        {error}
      </p>
    ) : helpText ? (
      <p id={`${fieldId}-help`} className="text-caption text-text-3">
        {helpText}
      </p>
    ) : null;

    const rules = isPasswordValidationEnabled ? (
      <ul className="mt-1 grid gap-0.5 text-caption">
        {matchValue !== undefined ? (
          <Rule
            met={passwordValue.length > 0 && passwordValue === matchValue}
            label="Passwords match"
          />
        ) : (
          PASSWORD_RULES.map((rule) => (
            <Rule key={rule.label} met={rule.test(passwordValue)} label={rule.label} />
          ))
        )}
      </ul>
    ) : null;

    // Path 1 — children: your control in our frame, Input skipped entirely.
    if (children) {
      return (
        <div className={cn("flex flex-col gap-y-2", className)}>
          {label ? (
            <Label htmlFor={fieldId} required={props.required}>
              {label}
            </Label>
          ) : null}
          {children}
          {errorNode}
        </div>
      );
    }

    // Path 2 — inline types: the label belongs beside the control, so it is
    // passed DOWN into Input rather than rendered above.
    const isInline = type === "checkbox" || (type === "radio" && !props.options);
    if (isInline) {
      return (
        <div className={cn("flex flex-col gap-y-2", className)}>
          <Input
            ref={ref}
            id={fieldId}
            type={type}
            label={label}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={handleChange}
            className={inputClassName}
            {...props}
          />
          {errorNode}
        </div>
      );
    }

    // Path 3 — default: label above, control, then rules / error / helpText.
    return (
      <div className={cn("flex flex-col gap-y-2", className)}>
        <Input
          ref={ref}
          id={fieldId}
          type={type}
          label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={handleChange}
          className={cn(error && "border-destructive", inputClassName)}
          {...props}
        />
        {rules}
        {errorNode}
      </div>
    );
  },
);
