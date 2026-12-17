"use client";

import { useMemo, useState } from "react";

import { categoryHooks, type Category } from "@/entities/category";
import { componentHooks, type Component, type MountingType } from "@/entities/component";
import { usePartLookup, type PartLookupResult } from "@/entities/part-lookup";
import { PlacementFields, type PlacementValues } from "@/entities/storage";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Search } from "lucide-react";

import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { H3, Muted } from "@/shared/ui/typography";
import { toast } from "@/shared/ui/toast";

const MOUNTING_OPTIONS: { value: MountingType; label: string }[] = [
  { value: "THROUGH_HOLE", label: "Through hole" },
  { value: "SMT", label: "SMT" },
];

/**
 * Composing a component from its category's axes.
 *
 * There is no catalogue of finished parts to pick from, because there cannot
 * be one: across these categories the cross-product of value, package and
 * every rating is roughly 20.8 million combinations, so any enumerated list is
 * missing the variant somebody needs. The category carries the axes instead —
 * names, values, packages and one closed list per rating — and the component
 * row is created the moment someone composes one.
 *
 * So every property is chosen, never typed, and any valid combination is
 * reachable: a 10k in an axial body at 1/2W exists as soon as it is picked,
 * without anyone having written it down first.
 *
 * The axes are not cross-constrained. An 0603 can be paired with a 1 W rating,
 * which no manufacturer makes — encoding each maker's real combinations is the
 * 20-million-row problem again, and an ERP records what was actually bought.
 */
export function AddComponentModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  /**
   * The component that was just composed. Intake uses it to select the part
   * straight away — having composed it, hunting for it in the picker is a
   * step nobody should have to take.
   */
  onCreated?: (component: Component) => void;
}) {
  const categories = categoryHooks.useGetAll({ isActive: "true", limit: 100 });
  const { create, isCreating } = componentHooks.useCreate();

  const [categoryId, setCategoryId] = useState("");
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [packageType, setPackageType] = useState("");
  const [mountingType, setMountingType] = useState<string>("");
  const [attributes, setAttributes] = useState<Record<string, string>>({});
  const [placement, setPlacement] = useState<PlacementValues>({
    rack: "",
    location: "",
    bin: "",
  });
  const [reorderLevel, setReorderLevel] = useState("0");
  const [mpn, setMpn] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lookupQuery, setLookupQuery] = useState("");
  const lookup = usePartLookup();

  const category: Category | undefined = useMemo(
    () => categories.items.find((c) => c.id === categoryId),
    [categories.items, categoryId],
  );

  /** A new category means new axes, so nothing chosen under the old one survives. */
  const pickCategory = (next: string) => {
    setCategoryId(next);
    setName("");
    setValue("");
    setPackageType("");
    setMountingType("");
    setAttributes({});
  };

  const isComplete =
    Boolean(categoryId && name && value && packageType) &&
    (category?.fields ?? []).every(
      (field) => !field.required || Boolean(attributes[field.key]),
    );

  const save = async () => {
    if (!isComplete) {
      setError("Fill in every choice above first.");
      return;
    }
    if (!placement.bin) {
      setError("Give it a bin — one component per bin in the assembly hall.");
      return;
    }

    try {
      const created = await create({
        categoryId,
        name,
        value,
        packageType,
        ...(mountingType ? { mountingType: mountingType as MountingType } : {}),
        attributes,
        ...placement,
        unit: "pcs",
        reorderLevel: Number.parseInt(reorderLevel, 10) || 0,
        ...(mpn.trim() ? { mpn: mpn.trim() } : {}),
      });
      toast.success(`Added as ${created.sku}`);
      onCreated?.(created);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save");
    }
  };

  const asOptions = (values: string[]) => values.map((v) => ({ value: v, label: v }));

  /**
   * Takes what the distributor said and fills in only the parts of it this
   * system can actually represent.
   *
   * A suggested value is used ONLY if the category offers it. Mouser spells
   * things its own way and its attribute units vary by manufacturer, so a
   * value outside the option set cannot be selected — pre-filling it would put
   * the form in a state that looks chosen but submits blank. Anything that
   * does not match is left for a person to pick, which is also the honest
   * signal that the guess was not good enough.
   */
  const applySuggestion = (part: PartLookupResult) => {
    const target = part.categoryName
      ? categories.items.find((c) => c.name === part.categoryName)
      : undefined;
    const next = target ?? category;
    if (!next) {
      setError(`Could not tell which category ${part.mpn} belongs to — pick one and try again.`);
      return;
    }

    const offered = (options: string[], suggested: string | null) =>
      suggested && (options.length === 0 || options.includes(suggested)) ? suggested : "";

    if (next.id !== categoryId) {
      setCategoryId(next.id);
      setName("");
    }
    setValue(offered(next.valueOptions, part.value));
    setPackageType(offered(next.packageOptions, part.packageType));
    setMountingType(part.mountingType ?? "");
    setAttributes(
      Object.fromEntries(
        next.fields.flatMap((field) => {
          const picked = offered(field.options ?? [], part.attributes[field.key] ?? null);
          return picked ? [[field.key, picked]] : [];
        }),
      ),
    );
    if (part.mpn) setMpn(part.mpn);
    setError(null);
  };

  /**
   * An empty option list means the category is UNCONSTRAINED — which is where
   * every user-made category starts, since only the seed writes axes. The API
   * says so explicitly (assertComposable skips a list of length zero), so the
   * form has to agree: rendering an empty dropdown would leave such a category
   * impossible to add a component to at all.
   *
   * "No open-ended input by default" still holds. The seeded categories always
   * have options; free text appears only where there is genuinely nothing to
   * choose from yet.
   */
  const axisProps = (options: string[] | undefined, placeholder: string) =>
    (options?.length ?? 0) > 0
      ? { type: "select" as const, options: asOptions(options ?? []), placeholder }
      : { type: "text" as const, placeholder: `${placeholder} (no preset list yet)` };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Add a component"
      subtitle="Choose what it is, then say where it lives."
      className="sm:max-w-[640px]"
      cancelText="Cancel"
      confirmText={isCreating ? "Saving…" : "Add to inventory"}
      isConfirmDisabled={isCreating || !isComplete}
      onConfirm={() => void save()}
    >
      <div className="flex flex-col gap-5">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {/* Looking the part up is a shortcut, not the way in: the fields below
            work unchanged when no key is configured or Mouser is unreachable,
            because logging a delivery cannot wait on a third party. */}
        {lookup.isAvailable ? (
          <section className="flex flex-col gap-3 rounded-md border border-card-line bg-card-fill p-4">
            <div className="flex flex-col gap-1">
              <H3 className="text-body">Look it up</H3>
              <Muted>
                Search by part number and the choices below are filled in for you.
                Check them before saving — only values this system already knows
                are carried across.
              </Muted>
            </div>
            <div className="flex items-end gap-2">
              <InputGroup
                label="Part number"
                placeholder="RC0603FR-0710KL"
                value={lookupQuery}
                onValueChange={setLookupQuery}
                className="flex-1"
                inputClassName="font-mono"
                // Searching on Enter rather than per keystroke: the whole site
                // shares 1,000 lookups a day.
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    lookup.search(lookupQuery);
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                disabled={lookupQuery.trim().length < 2 || lookup.isSearching}
                onClick={() => lookup.search(lookupQuery)}
              >
                <Search className="size-4" />
                {lookup.isSearching ? "Searching…" : "Search"}
              </Button>
            </div>

            {lookup.error ? <Muted>{lookup.error}</Muted> : null}
            {lookup.isEmpty ? <Muted>Nothing matched. Compose it below instead.</Muted> : null}

            {lookup.parts.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {lookup.parts.map((part) => (
                  <li key={part.mpn}>
                    <button
                      type="button"
                      onClick={() => applySuggestion(part)}
                      className="flex w-full flex-col gap-0.5 rounded-md border border-card-line bg-base px-3 py-2 text-left transition-colors hover:border-card-line-strong hover:bg-card-hover"
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-caption">{part.mpn}</span>
                        {part.manufacturer ? (
                          <Badge variant="secondary">{part.manufacturer}</Badge>
                        ) : null}
                        {part.categoryName ? <Badge variant="outline">{part.categoryName}</Badge> : null}
                      </span>
                      {part.description ? (
                        <span className="text-caption text-text-2">{part.description}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <InputGroup
            label="Category"
            type="select"
            required
            placeholder="Pick a category"
            options={categories.items.map((c) => ({ value: c.id, label: c.name }))}
            value={categoryId}
            onValueChange={pickCategory}
          />
          <InputGroup
            label="Part"
            required
            disabled={!category}
            {...axisProps(category?.nameOptions, category ? "Pick a part" : "Pick a category first")}
            value={name}
            onValueChange={setName}
          />
          <InputGroup
            label="Value"
            required
            disabled={!category}
            {...axisProps(category?.valueOptions, category ? "Pick a value" : "Pick a category first")}
            value={value}
            onValueChange={setValue}
          />
          <InputGroup
            label="Package"
            required
            disabled={!category}
            {...axisProps(category?.packageOptions, category ? "Pick a package" : "Pick a category first")}
            value={packageType}
            onValueChange={setPackageType}
          />
          <InputGroup
            label="Mounting type"
            type="select"
            disabled={!category}
            placeholder="Not set"
            options={MOUNTING_OPTIONS}
            value={mountingType}
            onValueChange={setMountingType}
          />

          {/* One closed list per rating the category asks for. Independent of
              the package, which is the whole point — a 1/2W axial is as
              reachable as a 1/4W one. */}
          {(category?.fields ?? []).map((field) => (
            <InputGroup
              key={field.key}
              label={field.unit ? `${field.label} (${field.unit})` : field.label}
              required={field.required}
              // A category someone defined by hand may still have a text or
              // number field; only the seeded ones are all closed lists.
              {...((field.options?.length ?? 0) > 0
                ? {
                    type: "select" as const,
                    options: asOptions(field.options ?? []),
                    placeholder: `Pick a ${field.label.toLowerCase()}`,
                  }
                : { type: field.type, step: field.type === "number" ? "any" : undefined })}
              value={attributes[field.key] ?? ""}
              onValueChange={(next) =>
                setAttributes((current) => ({ ...current, [field.key]: next }))
              }
            />
          ))}
        </div>

        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <H3>Where it lives</H3>
            <Muted>Its ready-to-use place in the assembly hall. One component per bin.</Muted>
          </div>
          <PlacementFields area="ASSEMBLY_HALL" value={placement} onChange={setPlacement} />
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <InputGroup
            label="Reorder level"
            type="number"
            min={0}
            value={reorderLevel}
            onValueChange={setReorderLevel}
            helpText="Flagged as low at or below this."
          />
          <InputGroup
            label="Manufacturer part number"
            value={mpn}
            onValueChange={setMpn}
            helpText="Optional. The exact part you buy."
          />
        </div>

        <Muted>The SKU is generated from these choices when you save.</Muted>

        <div className="flex justify-start">
          <Button type="button" variant="link" size="sm" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
}
