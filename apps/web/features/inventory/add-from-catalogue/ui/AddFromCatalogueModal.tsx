"use client";

import { useMemo, useState } from "react";

import { categoryHooks, type CategoryField } from "@/entities/category";
import { componentHooks, type Component } from "@/entities/component";
import { PlacementFields, type PlacementValues } from "@/entities/storage";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { H3, Muted } from "@/shared/ui/typography";
import { toast } from "@/shared/ui/toast";

/**
 * Putting a catalogue part into use.
 *
 * Every property is chosen from a preset, never typed: the catalogue already
 * knows which values, packages and ratings exist, and a free input is how one
 * voltage rating becomes "50", "50V" and "50 V".
 *
 * The steps narrow each other down until exactly ONE part is left. Name, value
 * and package are not enough on their own — a 10k 0603 exists at 1% and at 5%,
 * and a 100uF radial at 16 V, 25 V and 50 V — so every field the category
 * marks as SKU-discriminating gets a step of its own. Without them the picker
 * would silently hand over whichever variant happened to come first.
 *
 * It UPDATES rather than creates. A catalogue part is already a row; "adding"
 * it means giving it a place on a shelf, which is one of the things that makes
 * a component count as in use.
 */
export function AddFromCatalogueModal({
  onClose,
  onUseCustom,
}: {
  onClose: () => void;
  /** Escape hatch for a part the catalogue has never heard of. */
  onUseCustom: () => void;
}) {
  const categories = categoryHooks.useGetAll({ isActive: "true", limit: 100 });
  const { update, isUpdating } = componentHooks.useUpdate();

  const [categoryId, setCategoryId] = useState("");
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [packageType, setPackageType] = useState("");
  const [ratings, setRatings] = useState<Record<string, string>>({});
  const [placement, setPlacement] = useState<PlacementValues>({
    rack: "",
    location: "",
    bin: "",
  });
  const [reorderLevel, setReorderLevel] = useState("0");
  const [mpn, setMpn] = useState("");
  const [error, setError] = useState<string | null>(null);

  /**
   * One request per category rather than a call per dropdown. The largest
   * category is under the API's page cap, so the whole branch of the catalogue
   * arrives at once and every narrowing below is local and instant.
   */
  const parts = componentHooks.useGetAll(
    categoryId
      ? { categoryId, isSystem: "true", isActive: "true", limit: 500, sort: "sku" }
      : { limit: 1, isSystem: "true" },
  );
  const inCategory = useMemo(
    () => (categoryId ? parts.items : []),
    [categoryId, parts.items],
  );

  const fields = useMemo<CategoryField[]>(
    () => categories.items.find((c) => c.id === categoryId)?.fields ?? [],
    [categories.items, categoryId],
  );

  const names = useMemo(() => distinct(inCategory.map((p) => p.name)), [inCategory]);
  const byName = useMemo(() => inCategory.filter((p) => p.name === name), [inCategory, name]);
  const values = useMemo(() => distinct(byName.map((p) => p.value ?? "")), [byName]);
  const byValue = useMemo(
    () => byName.filter((p) => (p.value ?? "") === value),
    [byName, value],
  );
  const packages = useMemo(
    () => distinct(byValue.map((p) => p.packageType ?? "")),
    [byValue],
  );
  // A single remaining choice is made for you rather than demanding a click
  // on a dropdown with one entry.
  const chosenPackage = packageType || (packages.length === 1 ? (packages[0] ?? "") : "");
  const byPackage = useMemo(
    () => byValue.filter((p) => (p.packageType ?? "") === chosenPackage),
    [byValue, chosenPackage],
  );

  /**
   * One step per SKU-discriminating field, each narrowing what the next may
   * offer — exactly the same cascade as above, driven by the category rather
   * than hard-coded, so a category that gains a discriminator gains a step.
   */
  const { steps, remaining } = useMemo(() => {
    let rows = byPackage;
    const built: { field: CategoryField; options: string[]; chosen: string }[] = [];

    for (const field of fields.filter((f) => f.inSku)) {
      const options = distinct(rows.map((r) => r.attributes[field.key] ?? ""));
      const chosen = ratings[field.key] ?? (options.length === 1 ? (options[0] ?? "") : "");
      built.push({ field, options, chosen });
      if (chosen) rows = rows.filter((r) => (r.attributes[field.key] ?? "") === chosen);
    }
    return { steps: built, remaining: rows };
  }, [byPackage, fields, ratings]);

  const picked: Component | undefined = remaining.length === 1 ? remaining[0] : undefined;

  /** Every reset clears what follows it, or a stale pick survives the change. */
  const pickCategory = (next: string) => {
    setCategoryId(next);
    setName("");
    setValue("");
    setPackageType("");
    setRatings({});
  };

  const save = async () => {
    if (!picked) {
      setError("Keep narrowing until one part is left.");
      return;
    }
    if (!placement.bin) {
      setError("Give it a bin — that is what puts it into use.");
      return;
    }

    try {
      await update({
        id: picked.id,
        ...placement,
        reorderLevel: Number.parseInt(reorderLevel, 10) || 0,
        ...(mpn.trim() ? { mpn: mpn.trim() } : {}),
      });
      toast.success(`${picked.sku} is now in use`);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save");
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Add a component"
      subtitle="Pick the part from the catalogue, then say where it lives."
      className="sm:max-w-[640px]"
      cancelText="Cancel"
      confirmText={isUpdating ? "Saving…" : "Add to inventory"}
      isConfirmDisabled={isUpdating || !picked}
      onConfirm={() => void save()}
    >
      <div className="flex flex-col gap-5">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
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
            type="select"
            required
            disabled={!categoryId || parts.isLoading}
            placeholder={
              !categoryId ? "Pick a category first" : parts.isLoading ? "Loading…" : "Pick a part"
            }
            options={names.map((n) => ({ value: n, label: n }))}
            value={name}
            onValueChange={(next) => {
              setName(next);
              setValue("");
              setPackageType("");
              setRatings({});
            }}
          />
          <InputGroup
            label="Value"
            type="select"
            required
            disabled={!name}
            placeholder={name ? "Pick a value" : "Pick a part first"}
            options={values.map((v) => ({ value: v, label: v || "No value" }))}
            value={value}
            onValueChange={(next) => {
              setValue(next);
              setPackageType("");
              setRatings({});
            }}
          />
          <InputGroup
            label="Package"
            type="select"
            required
            disabled={!value}
            placeholder={value ? "Pick a package" : "Pick a value first"}
            options={packages.map((p) => ({ value: p, label: p || "No package" }))}
            value={chosenPackage}
            onValueChange={(next) => {
              setPackageType(next);
              setRatings({});
            }}
          />

          {steps.map(({ field, options, chosen }) => (
            <InputGroup
              key={field.key}
              label={field.unit ? `${field.label} (${field.unit})` : field.label}
              type="select"
              required
              disabled={!chosenPackage || options.length === 0}
              placeholder={chosenPackage ? `Pick a ${field.label.toLowerCase()}` : "Pick a package first"}
              options={options.map((o) => ({ value: o, label: o || "Not specified" }))}
              value={chosen}
              onValueChange={(next) =>
                setRatings((current) => ({ ...current, [field.key]: next }))
              }
            />
          ))}
        </div>

        {/* The part's remaining ratings, read-only: they describe what the part
            IS, and the API refuses to change them on a system row. */}
        {picked ? (
          <section className="flex flex-col gap-2 rounded-md border border-card-line bg-card-fill p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-caption">{picked.sku}</span>
              <Badge variant="secondary">From catalogue</Badge>
            </div>
            <Muted>
              {describe(picked, fields) || "This part has no extra ratings recorded."}
            </Muted>
          </section>
        ) : chosenPackage && remaining.length > 1 ? (
          <Muted>
            {remaining.length} parts still match — choose a rating above to settle it.
          </Muted>
        ) : null}

        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <H3>Where it lives</H3>
            <Muted>
              Its ready-to-use place in the assembly hall. One component per bin —
              this is what moves it out of the catalogue and into your inventory.
            </Muted>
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

        <div className="flex justify-start">
          <Button type="button" variant="link" size="sm" onClick={onUseCustom}>
            Part not in the catalogue?
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Sorted, numerically where the values are numbers. */
function distinct(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => {
    const x = Number(a);
    const y = Number(b);
    return Number.isFinite(x) && Number.isFinite(y) ? x - y : a.localeCompare(b);
  });
}

/** "Tolerance 1%, Power rating 1/10W", in the category's field order. */
function describe(component: Component, fields: CategoryField[]): string {
  return fields
    .flatMap((field) => {
      const value = component.attributes[field.key];
      if (!value) return [];
      return [`${field.label} ${value}${field.unit ? ` ${field.unit}` : ""}`];
    })
    .join(", ");
}
