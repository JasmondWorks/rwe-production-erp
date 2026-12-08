"use client";

import { useMemo, useState } from "react";

import type { PartyRef } from "@/entities/component-batch";
import type { InputOption } from "@/shared/ui/input";

/**
 * Backs one select-or-create party field.
 *
 * The combobox hands back EITHER an option's value (an id, because the user
 * picked) or raw text (because they typed). Which one it is cannot be read off
 * the string, so it is resolved against the options here — this is the single
 * place that mapping lives, rather than being repeated per field.
 */
export function usePartyField(options: InputOption[]) {
  const [value, setValue] = useState("");

  const ref = useMemo((): PartyRef | undefined => {
    const trimmed = value.trim();
    if (!trimmed) return undefined;

    const picked = options.find((option) => option.value === trimmed);
    if (picked) return { id: picked.value };

    // A typed name that already exists resolves to that row on the server, so
    // no duplicate is created and no error is raised.
    return { name: trimmed };
  }, [value, options]);

  const isNew = ref !== undefined && "name" in ref;

  return { value, setValue, ref, isNew };
}
