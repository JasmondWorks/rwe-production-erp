"use client";

import * as React from "react";
import { Eye, EyeOff, Mail } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import { Check, ChevronDown } from "lucide-react";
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

export interface InputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value"
> {
  label?: string;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  wrapperClassName?: string;
  options?: InputOption[];
  /**
   * `type="combobox"` only. Whether typing a value not in the list offers to
   * create it. True for select-or-create party fields (manufacturer, supplier
   * on intake); false for a picker over master data that can only be chosen.
   */
  allowCreate?: boolean;
  onValueChange?: (value: string) => void;
  onCheckedChange?: (checked: boolean | "indeterminate") => void;
  /** Widened so one component can hold a checkbox boolean too. */
  value?: string | number | readonly string[] | boolean;
}

// Controls are 16px (text-body) at every width: iOS zooms the page in when a
// smaller field takes focus.
const CONTROL_ROW = cn(
  "flex h-10 w-full items-center gap-2 rounded-lg border border-card-line bg-base px-3",
  "text-body text-text-1 transition-colors hover:border-card-line-strong",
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
      allowCreate,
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
        <div
          className={cn("grid w-full items-center gap-1.5", wrapperClassName)}
        >
          {label ? (
            <Label htmlFor={inputId} required={props.required}>
              {label}
            </Label>
          ) : null}
          <textarea
            id={inputId}
            name={name}
            disabled={disabled}
            rows={4}
            value={value as string | undefined}
            onChange={(event) => {
              onChange?.(
                event as unknown as React.ChangeEvent<HTMLInputElement>,
              );
              onValueChange?.(event.target.value);
            }}
            className={cn(
              "w-full rounded-lg border border-card-line bg-base px-3 py-2",
              "text-body text-text-1 placeholder:text-text-3 outline-none transition-colors hover:border-card-line-strong",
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
        <div
          className={cn("grid w-full items-center gap-1.5", wrapperClassName)}
        >
          {label ? (
            <Label htmlFor={inputId} required={props.required}>
              {label}
            </Label>
          ) : null}
          <Select
            value={value === undefined ? undefined : String(value)}
            disabled={disabled}
            name={name}
            onValueChange={(next) => {
              onValueChange?.(next);
              // register() callers receive the raw string, not an event.
              onChange?.(
                next as unknown as React.ChangeEvent<HTMLInputElement>,
              );
            }}
          >
            <SelectTrigger
              id={inputId}
              className={className}
              aria-invalid={props["aria-invalid"]}
            >
              {iconLeft ? (
                <span className="text-text-3">{iconLeft}</span>
              ) : null}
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

    // ---- combobox: pick one, or type a new one --------------------------
    if (type === "combobox") {
      return (
        <ComboboxBranch
          inputId={inputId}
          label={label}
          required={props.required}
          name={name}
          disabled={disabled}
          options={options ?? []}
          value={value === undefined || value === null ? "" : String(value)}
          placeholder={props.placeholder}
          invalid={props["aria-invalid"]}
          describedBy={props["aria-describedby"]}
          className={className}
          wrapperClassName={wrapperClassName}
          allowCreate={allowCreate}
          onValueChange={onValueChange}
          onChange={onChange}
        />
      );
    }

    // ---- radio ---------------------------------------------------------
    if (type === "radio") {
      return (
        <div className={cn("grid w-full gap-2", wrapperClassName)}>
          {label ? (
            <Label required={props.required}>{label}</Label>
          ) : null}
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
                  className={cn(
                    "flex items-start gap-2",
                    option.containerClassName,
                  )}
                >
                  <RadioGroupItem
                    value={option.value}
                    id={optionId}
                    className="mt-0.5"
                  />
                  <div className="grid gap-0.5">
                    <Label
                      htmlFor={optionId}
                      className={cn("font-normal", option.labelClassName)}
                    >
                      {option.label}
                    </Label>
                    {option.description ? (
                      <span className="text-caption text-text-3">
                        {option.description}
                      </span>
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
            <Label htmlFor={inputId} className="font-normal" required={props.required}>
              {label}
            </Label>
          ) : null}
        </div>
      );
    }

    // ---- plain inputs --------------------------------------------------
    const isPassword = type === "password";
    const resolvedType = isPassword && showPassword ? "text" : type;

    const left =
      iconLeft ?? (type === "email" ? <Mail className="size-4" /> : undefined);
    const right =
      iconRight ??
      (isPassword ? (
        <button
          type="button"
          onClick={() => setShowPassword((shown) => !shown)}
          aria-label={showPassword ? "Hide password" : "Show password"}
          className="flex size-7 cursor-pointer items-center justify-center rounded-md text-text-3 transition-colors hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {showPassword ? (
            <EyeOff className="size-4" aria-hidden />
          ) : (
            <Eye className="size-4" aria-hidden />
          )}
        </button>
      ) : undefined);

    return (
      <div className={cn("grid w-full items-center gap-1.5", wrapperClassName)}>
        {label ? (
          <Label htmlFor={inputId} required={props.required}>
            {label}
          </Label>
        ) : null}
        <div
          className={cn(CONTROL_ROW, type === "number" && "numeric", className)}
        >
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
            // BARE_INPUT only. CONTROL_ROW owns the border, radius, height
            // and padding, and it is already on the wrapper — putting it here
            // too drew a second rounded border inside the first.
            className={cn(BARE_INPUT, type === "number" && "numeric")}
            {...props}
          />
          {/* A flex sibling like `left`, not absolutely positioned: the
              wrapper is a flex row and carries no `relative`, so an absolute
              child anchored to it would escape to the nearest positioned
              ancestor. */}
          {right ? (
            <span className="flex shrink-0 items-center text-text-3">{right}</span>
          ) : null}
        </div>
      </div>
    );
  },
);

/**
 * Pick an existing option, or type one that does not exist yet.
 *
 * The value channel carries EITHER an option's `value` (picked) or the raw
 * text (typed). Callers distinguish the two by looking the value up in their
 * own options — which is exactly what the server needs to decide between
 * referencing a row and creating one.
 *
 * Kept in this file deliberately: a control is a branch of Input, not a
 * sibling component. This is the part of the branch worth its own function
 * because it owns keyboard state.
 */
function ComboboxBranch({
  inputId,
  label,
  required,
  name,
  disabled,
  options,
  value,
  placeholder,
  invalid,
  describedBy,
  className,
  wrapperClassName,
  allowCreate = true,
  onValueChange,
  onChange,
}: {
  inputId: string;
  label?: string;
  required?: boolean;
  name?: string;
  disabled?: boolean;
  options: InputOption[];
  value: string;
  placeholder?: string;
  invalid?: React.AriaAttributes["aria-invalid"];
  describedBy?: string;
  className?: string;
  wrapperClassName?: string;
  allowCreate?: boolean;
  onValueChange?: (value: string) => void;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
}) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  /**
   * What the user has typed. `null` means "not editing", so the box shows the
   * resolved label of a picked option rather than its id.
   */
  const [query, setQuery] = React.useState<string | null>(null);

  const picked = options.find((option) => option.value === value);
  const text = query ?? picked?.label ?? value;

  const matches = React.useMemo(() => {
    const needle = text.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) =>
      option.label.toLowerCase().includes(needle),
    );
  }, [options, text]);

  const exact = matches.some(
    (option) => option.label.toLowerCase() === text.trim().toLowerCase(),
  );
  // Only a select-or-create field may offer to create. A plain searchable
  // picker over master data must say "no match", not promise to add a row it
  // has no way to create.
  const isNew = allowCreate && text.trim().length > 0 && !exact;

  const emit = (next: string) => {
    onValueChange?.(next);
    onChange?.({
      target: { name, value: next },
    } as unknown as React.ChangeEvent<HTMLInputElement>);
  };

  const choose = (option: InputOption) => {
    setQuery(null);
    setIsOpen(false);
    emit(option.value);
  };

  return (
    <div className={cn("grid w-full items-center gap-1.5", wrapperClassName)}>
      {label ? (
        <Label htmlFor={inputId} required={required}>
          {label}
        </Label>
      ) : null}
      <div className="relative">
        <div className={cn(CONTROL_ROW, className)}>
          <input
            id={inputId}
            name={name}
            type="text"
            disabled={disabled}
            value={text}
            placeholder={placeholder}
            role="combobox"
            aria-expanded={isOpen}
            aria-controls={`${inputId}-listbox`}
            aria-autocomplete="list"
            aria-invalid={invalid}
            aria-describedby={describedBy}
            autoComplete="off"
            onFocus={() => setIsOpen(true)}
            // A click outside lands as blur; deferring lets a click on an
            // option register before the list unmounts.
            onBlur={() => window.setTimeout(() => setIsOpen(false), 120)}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
              setIsOpen(true);
              emit(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setIsOpen(true);
                setActive((index) => Math.min(index + 1, matches.length - 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((index) => Math.max(index - 1, 0));
              } else if (event.key === "Enter" && isOpen) {
                const option = matches[active];
                // Only intercept Enter when it would pick something, so a
                // typed-new value still submits the form.
                if (option) {
                  event.preventDefault();
                  choose(option);
                }
              } else if (event.key === "Escape") {
                setIsOpen(false);
              }
            }}
            className={BARE_INPUT}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle options"
            disabled={disabled}
            // onMouseDown + preventDefault, same trick as the option
            // buttons: stops the input's onBlur from firing first.
            onMouseDown={(event) => {
              event.preventDefault();
              setIsOpen((open) => !open);
            }}
            className="shrink-0 disabled:pointer-events-none"
          >
            <ChevronDown className="size-4 text-text-3" aria-hidden />
          </button>
        </div>

        {isOpen ? (
          <ul
            id={`${inputId}-listbox`}
            role="listbox"
            className={cn(
              "absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md",
              "border border-card-line bg-surface py-1",
            )}
          >
            {matches.map((option, index) => (
              <li key={option.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  // onMouseDown, not onClick: blur fires first otherwise.
                  onMouseDown={(event) => {
                    event.preventDefault();
                    choose(option);
                  }}
                  onMouseEnter={() => setActive(index)}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-2 text-left text-body-sm",
                    index === active
                      ? "bg-card-fill text-text-1"
                      : "text-text-2",
                  )}
                >
                  {option.value === value ? (
                    <Check
                      className="size-3.5 shrink-0 text-accent"
                      aria-hidden
                    />
                  ) : (
                    <span className="size-3.5 shrink-0" />
                  )}
                  {option.label}
                </button>
              </li>
            ))}

            {isNew ? (
              <li
                className={cn(
                  "px-3 py-2 text-caption text-text-3",
                  matches.length > 0 && "border-t border-card-line",
                )}
              >
                <span className="text-accent">&ldquo;{text.trim()}&rdquo;</span>{" "}
                will be added as a new entry
              </li>
            ) : null}

            {matches.length === 0 && !isNew ? (
              <li className="px-3 py-2 text-caption text-text-3">
                {options.length === 0
                  ? "Nothing to pick yet"
                  : `No match for \u201C${text.trim()}\u201D`}
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
