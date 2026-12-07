"use client";

import * as React from "react";
import { Eye, EyeOff, Mail } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import { Checkbox } from "./checkbox";
import { Label } from "./label";
import { RadioGroup, RadioGroupItem } from "./radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";

/**
 * THE polymorphic input. It switches internally on `type` and renders the right
 * control.
 *
 * There is no SelectField, CheckboxField, RadioField or TextareaField — adding
 * a control means adding a BRANCH HERE, not a sibling component.
 *
 * Note the change-event shapes: `select`, `radio` and `checkbox` do not emit
 * real DOM events, so each synthesises one for `register()` callers AND exposes
 * a value channel. Under React Hook Form those three need a `Controller`;
 * `register()` alone appears to work and then yields undefined on submit.
 */

export interface InputOption {
  label: string;
  value: string;
  description?: string;
  containerClassName?: string;
  labelClassName?: string;
}

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value"> {
  label?: string;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  wrapperClassName?: string;
  options?: InputOption[];
  onValueChange?: (value: string) => void;
  onCheckedChange?: (checked: boolean | "indeterminate") => void;
  /** Widened so one component can hold a checkbox boolean too. */
  value?: string | number | readonly string[] | boolean;
}

const CONTROL_ROW = cn(
  "flex h-11 w-full items-center gap-2 rounded-md border border-card-line bg-card-fill px-3",
  "text-body-sm text-text-1 transition-colors",
  "focus-within:border-accent-border focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
  "has-disabled:cursor-not-allowed has-disabled:opacity-50",
  "aria-invalid:border-destructive",
);

const BARE_INPUT = cn(
  "h-full w-full min-w-0 bg-transparent text-text-1 outline-none",
  "placeholder:text-text-3",
  "disabled:cursor-not-allowed",
  // Native date/time indicators clash with the token palette.
  "[&::-webkit-calendar-picker-indicator]:opacity-60",
  "[&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
);

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      className,
      wrapperClassName,
      type = "text",
      label,
      iconLeft,
      iconRight,
      options,
      onValueChange,
      onCheckedChange,
      onChange,
      value,
      id,
      name,
      disabled,
      ...props
    },
    ref,
  ) {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const [showPassword, setShowPassword] = React.useState(false);

    // ---- textarea ------------------------------------------------------
    if (type === "textarea") {
      return (
        <div className={cn("grid w-full items-center gap-1.5", wrapperClassName)}>
          {label ? <Label htmlFor={inputId}>{label}</Label> : null}
          <textarea
            id={inputId}
            name={name}
            disabled={disabled}
            rows={4}
            value={value as string | undefined}
            onChange={(event) => {
              onChange?.(event as unknown as React.ChangeEvent<HTMLInputElement>);
              onValueChange?.(event.target.value);
            }}
            className={cn(
              "w-full rounded-md border border-card-line bg-card-fill px-3 py-2",
              "text-body-sm text-text-1 placeholder:text-text-3 outline-none transition-colors",
              "focus-within:border-accent-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              "disabled:cursor-not-allowed disabled:opacity-50",
              "aria-invalid:border-destructive",
              className,
            )}
            {...(props as unknown as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
          />
        </div>
      );
    }

    // ---- select --------------------------------------------------------
    if (type === "select") {
      const selected = options?.find((option) => option.value === value);

      return (
        <div className={cn("grid w-full items-center gap-1.5", wrapperClassName)}>
          {label ? <Label htmlFor={inputId}>{label}</Label> : null}
          <Select
            value={value === undefined ? undefined : String(value)}
            disabled={disabled}
            name={name}
            onValueChange={(next) => {
              onValueChange?.(next);
              // register() callers receive the raw string, not an event.
              onChange?.(next as unknown as React.ChangeEvent<HTMLInputElement>);
            }}
          >
            <SelectTrigger id={inputId} className={className} aria-invalid={props["aria-invalid"]}>
              {iconLeft ? <span className="text-text-3">{iconLeft}</span> : null}
              {/* The label is passed explicitly: SelectValue otherwise resolves
                  it from portalled items that are unmounted on the server, so a
                  pre-filled select renders blank in server HTML. */}
              <SelectValue placeholder={props.placeholder ?? "Select…"}>
                {selected?.label}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {(options ?? []).map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      );
    }

    // ---- radio ---------------------------------------------------------
    if (type === "radio") {
      return (
        <div className={cn("grid w-full gap-2", wrapperClassName)}>
          {label ? <Label>{label}</Label> : null}
          <RadioGroup
            value={value === undefined ? undefined : String(value)}
            disabled={disabled}
            name={name}
            onValueChange={(next) => {
              onValueChange?.(next);
              onChange?.({
                target: { name, value: next },
              } as unknown as React.ChangeEvent<HTMLInputElement>);
            }}
            className={className}
          >
            {(options ?? []).map((option) => {
              const optionId = `${inputId}-${option.value}`;
              return (
                <div
                  key={option.value}
                  className={cn("flex items-start gap-2", option.containerClassName)}
                >
                  <RadioGroupItem value={option.value} id={optionId} className="mt-0.5" />
                  <div className="grid gap-0.5">
                    <Label
                      htmlFor={optionId}
                      className={cn("font-normal", option.labelClassName)}
                    >
                      {option.label}
                    </Label>
                    {option.description ? (
                      <span className="text-caption text-text-3">{option.description}</span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </RadioGroup>
        </div>
      );
    }

    // ---- checkbox ------------------------------------------------------
    if (type === "checkbox") {
      return (
        <div className={cn("flex items-center gap-2", wrapperClassName)}>
          <Checkbox
            id={inputId}
            name={name}
            disabled={disabled}
            checked={value as boolean | undefined}
            aria-invalid={props["aria-invalid"]}
            onCheckedChange={(next) => {
              onCheckedChange?.(next);
              onChange?.({
                target: { name, value: next, checked: next === true },
              } as unknown as React.ChangeEvent<HTMLInputElement>);
            }}
            className={className}
          />
          {label ? (
            <Label htmlFor={inputId} className="font-normal">
              {label}
            </Label>
          ) : null}
        </div>
      );
    }

    // ---- plain inputs --------------------------------------------------
    const isPassword = type === "password";
    const resolvedType = isPassword && showPassword ? "text" : type;

    const left = iconLeft ?? (type === "email" ? <Mail className="size-4" /> : undefined);
    const right =
      iconRight ??
      (isPassword ? (
        <button
          type="button"
          onClick={() => setShowPassword((shown) => !shown)}
          aria-label={showPassword ? "Hide password" : "Show password"}
          className="text-text-3 transition-colors hover:text-text-1"
        >
          {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      ) : undefined);

    return (
      <div className={cn("grid w-full items-center gap-1.5", wrapperClassName)}>
        {label ? <Label htmlFor={inputId}>{label}</Label> : null}
        <div className={cn(CONTROL_ROW, type === "number" && "numeric", className)}>
          {left ? <span className="shrink-0 text-text-3">{left}</span> : null}
          <input
            ref={ref}
            id={inputId}
            name={name}
            type={resolvedType}
            disabled={disabled}
            value={value as string | number | readonly string[] | undefined}
            onChange={(event) => {
              onChange?.(event);
              onValueChange?.(event.target.value);
            }}
            className={BARE_INPUT}
            {...props}
          />
          {right ? <span className="shrink-0">{right}</span> : null}
        </div>
      </div>
    );
  },
);
