"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import type { CategoryField } from "@/entities/category";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import { H3, Muted } from "@/shared/ui/typography";

const TYPES = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "select", label: "List of choices" },
];

/**
 * Edits the extra inputs a category asks for when a component is added to it.
 *
 * A field's `key` is fixed when it is created and never shown: components
 * store their values under it, so renaming a field must not orphan them.
 */
export function CategoryFieldsEditor({
  value,
  onChange,
  error,
}: {
  value: CategoryField[];
  onChange: (next: CategoryField[]) => void;
  error?: string;
}) {
  const addField = () =>
    onChange([
      ...value,
      { key: `f${Date.now().toString(36)}`, label: "", type: "text", required: false },
    ]);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <H3>Component fields</H3>
        <Muted>Shown when someone adds a component to this category.</Muted>
      </div>

      {value.map((field) => (
        <FieldRow
          key={field.key}
          field={field}
          onChange={(next) =>
            onChange(value.map((row) => (row.key === field.key ? next : row)))
          }
          onRemove={() => onChange(value.filter((row) => row.key !== field.key))}
        />
      ))}

      <InputGroup error={error}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          disabled={value.length >= 20}
          onClick={addField}
        >
          <Plus />
          Add a field
        </Button>
      </InputGroup>
    </section>
  );
}

function FieldRow({
  field,
  onChange,
  onRemove,
}: {
  field: CategoryField;
  onChange: (next: CategoryField) => void;
  onRemove: () => void;
}) {
  // Kept as typed: re-joining the parsed list would eat a trailing comma.
  const [choices, setChoices] = useState(field.options?.join(", ") ?? "");

  const parse = (text: string) =>
    text
      .split(",")
      .map((choice) => choice.trim())
      .filter(Boolean);

  return (
    <div className="flex flex-col gap-3 rounded-md border border-card-line p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <InputGroup
          label="Field name"
          placeholder="Tolerance"
          value={field.label}
          onValueChange={(label) => onChange({ ...field, label })}
        />
        <InputGroup
          label="Kind"
          type="select"
          options={TYPES}
          value={field.type}
          onValueChange={(next) => {
            const type = next as CategoryField["type"];
            // The API keeps only what the kind uses.
            onChange({
              key: field.key,
              label: field.label,
              required: field.required,
              type,
              ...(type === "select" ? { options: parse(choices) } : { unit: field.unit }),
            });
          }}
        />
        {field.type === "select" ? (
          <InputGroup
            label="Choices"
            placeholder="1%, 5%, 10%"
            helpText="Separate with commas."
            className="sm:col-span-2"
            value={choices}
            onValueChange={(text) => {
              setChoices(text);
              onChange({ ...field, options: parse(text) });
            }}
          />
        ) : (
          <InputGroup
            label="Unit"
            placeholder="V"
            value={field.unit ?? ""}
            onValueChange={(unit) => onChange({ ...field, unit })}
          />
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <InputGroup
          label="Required"
          type="checkbox"
          value={field.required}
          onCheckedChange={(next) => onChange({ ...field, required: next === true })}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove field ${field.label}`.trim()}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </div>
    </div>
  );
}
