"use client";

import type { StorageArea } from "@erp/contracts";

import { InputGroup } from "@/shared/ui/input-group";

import { useStorage } from "../model/useStorage";

export interface PlacementValues {
  rack: string;
  location: string;
  bin: string;
}

// The API stores names in upper case, so "s1" typed is the rack "S1".
const find = <T extends { name: string }>(rows: T[] | undefined, name: string) =>
  rows?.find((row) => row.name === name.trim().toUpperCase());

const toOptions = (rows: { name: string }[] | undefined) =>
  (rows ?? []).map((row) => ({ value: row.name, label: row.name }));

/**
 * Rack > location > bin: pick existing ones, or type a new name to create it.
 * Each list holds only what is inside the level above.
 */
export function PlacementFields({
  area,
  value,
  onChange,
  error,
}: {
  area: StorageArea;
  value: PlacementValues;
  onChange: (next: PlacementValues) => void;
  error?: string;
}) {
  const { racks } = useStorage(area);
  const rack = find(racks, value.rack);
  const location = find(rack?.locations, value.location);

  return (
    <InputGroup error={error}>
      <div className="grid gap-4 sm:grid-cols-3">
        <InputGroup
          label="Rack"
          type="combobox"
          options={toOptions(racks)}
          value={value.rack}
          onValueChange={(next) =>
            onChange({ rack: next, location: value.location, bin: value.bin })
          }
        />
        <InputGroup
          label="Location"
          type="combobox"
          options={toOptions(rack?.locations)}
          value={value.location}
          onValueChange={(next) =>
            onChange({ rack: value.rack, location: next, bin: value.bin })
          }
        />
        <InputGroup
          label="Bin"
          type="combobox"
          options={toOptions(location?.bins)}
          value={value.bin}
          onValueChange={(next) =>
            onChange({ rack: value.rack, location: value.location, bin: next })
          }
        />
      </div>
    </InputGroup>
  );
}
