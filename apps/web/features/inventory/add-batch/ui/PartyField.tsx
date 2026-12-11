"use client";

import { Sparkles } from "lucide-react";

import { InputGroup } from "@/shared/ui/input-group";
import type { InputOption } from "@/shared/ui/input";
import { Muted } from "@/shared/ui/typography";

import { toPartyRef } from "../model/partyRef";

/**
 * Pick a manufacturer or supplier, or type one that is not listed yet —
 * intake must not send someone to a master-data screen mid-count.
 */
export function PartyField({
  label,
  placeholder,
  options,
  value,
  onValueChange,
}: {
  label: string;
  placeholder: string;
  options: InputOption[];
  value: string;
  onValueChange: (next: string) => void;
}) {
  const ref = toPartyRef(value, options);

  return (
    <div className="flex flex-col gap-1">
      <InputGroup
        label={label}
        type="combobox"
        required
        placeholder={placeholder}
        options={options}
        value={value}
        onValueChange={onValueChange}
        helpText="Pick from the list, or type a new name."
      />
      {ref && "name" in ref ? (
        <Muted className="flex items-center gap-1 text-accent">
          <Sparkles className="size-3.5" aria-hidden />
          New {label.toLowerCase()} — will be created
        </Muted>
      ) : null}
    </div>
  );
}
