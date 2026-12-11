import type { PartyRef } from "@/entities/component-batch";
import type { InputOption } from "@/shared/ui/input";

/**
 * Resolves what a select-or-create combobox holds.
 *
 * It hands back EITHER an option's value (an id, because the user picked) or
 * raw text (because they typed). Which one cannot be read off the string, so
 * it is looked up in the options here — the single place that mapping lives.
 */
export function toPartyRef(value: string, options: InputOption[]): PartyRef | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;

  // A typed name that already exists resolves to that row on the server, so
  // no duplicate is created and no error is raised.
  return options.some((option) => option.value === trimmed)
    ? { id: trimmed }
    : { name: trimmed };
}

/** What to call the party on screen: the option's name, or the text typed. */
export function partyLabel(value: string, options: InputOption[]): string {
  return options.find((option) => option.value === value.trim())?.label ?? value.trim();
}
