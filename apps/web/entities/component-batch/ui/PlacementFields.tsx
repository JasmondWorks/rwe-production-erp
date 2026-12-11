import { InputGroup } from "@/shared/ui/input-group";

export interface PlacementValues {
  rack: string;
  location: string;
  bin: string;
}

/** Rack > location > bin, widest first. Where a batch sits in the store. */
export function PlacementFields({
  value,
  onChange,
}: {
  value: PlacementValues;
  onChange: (next: PlacementValues) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <InputGroup
        label="Rack"
        placeholder="S1"
        value={value.rack}
        onValueChange={(rack) => onChange({ ...value, rack })}
      />
      <InputGroup
        label="Location"
        placeholder="A"
        value={value.location}
        onValueChange={(location) => onChange({ ...value, location })}
      />
      <InputGroup
        label="Bin"
        placeholder="01"
        value={value.bin}
        onValueChange={(bin) => onChange({ ...value, bin })}
      />
    </div>
  );
}
