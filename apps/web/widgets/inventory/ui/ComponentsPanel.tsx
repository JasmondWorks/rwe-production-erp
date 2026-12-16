"use client";

import { useEffect, useState } from "react";
import { useQueryState } from "nuqs";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Lock, Pencil, Plus, Search } from "lucide-react";

import { categoryHooks, type CategoryField } from "@/entities/category";
import {
  componentHooks,
  createComponentSchema,
  StockBadge,
  type Component,
  type CreateComponentValues,
  type MountingType,
} from "@/entities/component";
import { PlacementFields } from "@/entities/storage";
import { AddFromCatalogueModal } from "@/features/inventory/add-from-catalogue";
import { useAuth } from "@/shared/auth/AuthProvider";
import { formatPlacement } from "@/shared/lib/placement";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { toast } from "@/shared/ui/toast";
import { H3, Muted } from "@/shared/ui/typography";
import { useMasterDataQuery } from "@/widgets/master-data";

/**
 * `unit` and `reorderLevel` carry .default(), so the schema's input and output
 * types differ. React Hook Form's third generic is for exactly this: the form
 * holds the input shape, and handleSubmit hands the resolver's output to the
 * submit handler — which is what the API expects.
 */
type ComponentFormValues = z.input<typeof createComponentSchema>;

const MOUNTING_LABELS: Record<MountingType, string> = {
  THROUGH_HOLE: "Through hole",
  SMT: "SMT",
};

/** Radix reserves "" for "no selection", so clearing needs a value of its own. */
const NOT_SET = "NOT_SET";

const withNotSet = (options: { value: string; label: string }[]) => [
  { value: NOT_SET, label: "Not set" },
  ...options,
];

const EMPTY_FORM: ComponentFormValues = {
  categoryId: "",
  name: "",
  unit: "pcs",
  reorderLevel: 0,
  mountingType: null,
  attributes: {},
  rack: "",
  location: "",
  bin: "",
};

const dash = <span className="text-text-3">—</span>;

/** The "no category picked" tab. Not a category id, so it cannot collide. */
const ALL = "all";

/** Which of the two component screens this panel is rendering. */
export type ComponentScope = "in-use" | "catalogue";

/**
 * What a system component IS is read-only — the API refuses these fields on a
 * seeded row (SYSTEM_RECORD), so the form must not offer them. Everything else
 * is this site's own fact about the part and stays editable.
 */
const LOCKED_ON_SYSTEM = "Part of the seeded catalogue — this cannot be changed.";

/**
 * What a component IS, independent of how many are on the shelf. On-hand and
 * the low flag are derived from the batches, so this panel never stores a
 * quantity — it reports what the ledger says.
 *
 * Rendered in two SCOPES, which are different screens rather than one screen
 * with a filter:
 *
 * - `in-use` is the working inventory — parts this site holds, has placed, has
 *   added itself, or needs for an active product. This is what "components"
 *   means when someone is doing their job.
 * - `catalogue` is the ~950-component reference of standard parts, there so a
 *   BOM can name any of them without someone typing it first. It is browsed
 *   and searched, not scrolled.
 *
 * Keeping them apart is the point: mixing them made the working list open on
 * hundreds of parts nobody has ever handled, and made every catalogue entry
 * look like understocked inventory.
 */
export function ComponentsPanel({ scope = "in-use" }: { scope?: ComponentScope }) {
  const { role } = useAuth();
  const canManage = role === "ADMIN" || role === "STORE";
  const isCatalogue = scope === "catalogue";

  const listQuery = useMasterDataQuery();
  const [lowOnly, setLowOnly] = useState(false);

  /**
   * The active category tab lives in the URL (jasmond-state), so a link to
   * "the capacitors" restores the tab, its columns and its page.
   */
  const [categoryTab, setCategoryTab] = useQueryState("category", { defaultValue: ALL });

  const categories = categoryHooks.useGetAll({ isActive: "true", limit: 100 });

  /**
   * Matched by NAME rather than id so the URL reads `?category=Resistors` — and
   * falls back to All while the categories are still loading or the name in the
   * link no longer exists.
   */
  const activeCategory =
    categoryTab === ALL
      ? null
      : (categories.items.find((category) => category.name === categoryTab) ?? null);
  const activeFields = activeCategory?.fields ?? [];

  const list = componentHooks.useGetAll({
    ...listQuery.query,
    lowStock: lowOnly ? "true" : undefined,
    /**
     * The two scopes are disjoint by construction. Catalogue asked for NO
     * filter at first, which meant it also listed everything the working view
     * showed — so with nothing seeded yet the two tabs were identical, and the
     * split looked broken when it was only redundant.
     */
    ...(isCatalogue ? { isSystem: "true" as const } : { inUse: "true" as const }),
    categoryId: activeCategory?.id,
    sort: "sku",
  });
  const { create, isCreating } = componentHooks.useCreate();
  const { update, isUpdating } = componentHooks.useUpdate();

  const [editing, setEditing] = useState<Component | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  /**
   * Adding goes through the catalogue by default, so every property is picked
   * from a preset. The free-text form below is still reachable, but only via
   * "Part not in the catalogue?" — it is the exception, not the way in.
   */
  const [isPickingFromCatalogue, setIsPickingFromCatalogue] = useState(false);

  /**
   * The schema's INPUT type: `unit` and `reorderLevel` carry .default(), so
   * they are optional going in and required coming out. Typing the form with
   * the output type makes the resolver incompatible.
   */
  const form = useForm<ComponentFormValues, unknown, CreateComponentValues>({
    resolver: zodResolver(createComponentSchema),
    defaultValues: EMPTY_FORM,
  });

  useEffect(() => {
    form.reset(
      editing
        ? {
            categoryId: editing.category.id,
            name: editing.name,
            value: editing.value ?? undefined,
            packageType: editing.packageType ?? undefined,
            mountingType: editing.mountingType,
            attributes: editing.attributes,
            rack: editing.rack ?? "",
            location: editing.location ?? "",
            bin: editing.bin ?? "",
            mpn: editing.mpn ?? undefined,
            description: editing.description ?? undefined,
            unit: editing.unit,
            reorderLevel: editing.reorderLevel,
          }
        : EMPTY_FORM,
    );
  }, [editing, form]);

  const fieldsOf = (id: string): CategoryField[] =>
    categories.items.find((category) => category.id === id)?.fields ?? [];

  // The picked category decides which extra inputs the form shows.
  const formCategoryId = useWatch({ control: form.control, name: "categoryId" });
  const [rack, location, bin] = useWatch({
    control: form.control,
    name: ["rack", "location", "bin"],
  });
  const categoryFields = fieldsOf(formCategoryId);
  const formCategoryName = categories.items.find(
    (category) => category.id === formCategoryId,
  )?.name;

  /**
   * Editing a seeded component: the API rejects any change to its identity with
   * SYSTEM_RECORD, so those inputs are shown read-only rather than letting
   * someone type into a field that will bounce. Placement, MPN, reorder level
   * and the description stay open — those are this site's facts, not the part's.
   */
  const isLocked = editing?.isSystem === true;

  const onSubmit = async (values: CreateComponentValues) => {
    // The form remembers values typed under a category picked earlier; only
    // the chosen one's fields are sent.
    const attributes: Record<string, string> = {};
    let isMissing = false;
    for (const field of fieldsOf(values.categoryId)) {
      const value = values.attributes?.[field.key];
      if (value) attributes[field.key] = value;
      else if (field.required) {
        isMissing = true;
        form.setError(`attributes.${field.key}`, { message: `${field.label} is required` });
      }
    }
    if (isMissing) return;

    // SKU is never typed here: generated on create, immutable after.
    const { sku: _sku, ...body } = { ...values, attributes };

    try {
      if (editing) {
        await update({ id: editing.id, ...body });
        toast.success("Component updated");
      } else {
        const created = await create(body);
        form.reset(EMPTY_FORM);
        toast.success(`Added as ${created.sku}`);
      }
      setIsOpen(false);
      setEditing(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save";
      if (message.startsWith("Bin ")) {
        form.setError("bin", { message });
        return;
      }
      form.setError("root", { message });
    }
  };

  /**
   * Two shapes of the same table.
   *
   * On ALL, a component's extra inputs are whatever its own category asked for,
   * so they can only be shown flattened into one "Properties" cell — the price
   * of seeing every part in one list.
   *
   * On a category tab every row shares one set of fields, so each becomes a real
   * column that sorts, scans and compares down the page. That is the whole
   * reason the tabs exist.
   */
  /**
   * A category can ask for up to five extra fields; five more columns is how
   * the table got to eighteen. The first two get columns of their own — the
   * field order in `catalogue.ts` is deliberate, so those are the ones that
   * discriminate (tolerance and power for a resistor, polarity and voltage for
   * a transistor) — and the rest collapse into one Properties cell.
   *
   * Hiding columns whose values happen to be identical was the obvious
   * alternative and is worse: it computes per page, so a column would appear
   * and vanish as you paginate.
   */
  const SPLIT_AT = 2;
  const columnFields = activeCategory ? activeFields.slice(0, SPLIT_AT) : [];
  const restFields = activeCategory ? activeFields.slice(SPLIT_AT) : [];

  const attributeColumns: TableColumn<Component>[] = [
    ...columnFields.map((field) => ({
      // Prefixed so a field keyed "name" or "value" cannot collide with a
      // column above it.
      key: `attr:${field.key}`,
      header: field.unit ? `${field.label} (${field.unit})` : field.label,
      // Every category field is a select now, so "is this a number" has to come
      // from the choices rather than the type. A voltage column still wants to
      // be right-aligned and tabular.
      numeric: (field.options?.length ?? 0) > 0 &&
        (field.options ?? []).every((option) => Number.isFinite(Number(option))),
      cell: (row: Component) => row.attributes[field.key] || dash,
    })),
    // On All, every row's category asks for something different, so a flattened
    // cell is the only honest option.
    ...(activeCategory && restFields.length === 0
      ? []
      : [
          {
            key: "attributes",
            header: "Properties",
            cell: (row: Component) =>
              describeAttributes(row, activeCategory ? restFields : fieldsOf(row.category.id)) ||
              dash,
          } satisfies TableColumn<Component>,
        ]),
  ];

  /**
   * At 16-18 columns the table was unreadable, and most of the width carried
   * nothing: the Name column repeated "Chip resistor" for 169 of 426 rows,
   * rack/location/bin took three columns to say one thing, and reorder level
   * belongs in the edit form rather than on every row.
   *
   * What identifies a component is its SKU, what it is, and its package. The
   * rest is either derived (stock) or detail.
   */
  const columns: readonly TableColumn<Component>[] = [
    {
      key: "sku",
      header: "SKU",
      primary: true,
      cell: (row) => (
        <span className="flex items-center gap-2">
          <span className="font-mono text-caption">{row.sku}</span>
          {row.isSystem ? (
            <Badge variant="secondary" title="Part of the seeded catalogue">
              System
            </Badge>
          ) : null}
        </span>
      ),
    },
    {
      // Name and value were two columns saying one thing. Which of the two
      // carries the identity depends on the category — "10k" for a resistor,
      // "STM32F103C8T6" for an MCU — so both are shown, stacked.
      key: "component",
      header: "Component",
      cell: (row) => (
        <span className="flex flex-col">
          <span>{row.name}</span>
          {row.value ? <span className="text-caption text-text-2">{row.value}</span> : null}
        </span>
      ),
    },
    // Redundant on a category tab: every row is in it.
    ...(activeCategory
      ? []
      : [
          {
            key: "category",
            header: "Category",
            cell: (row: Component) => row.category.name,
          } satisfies TableColumn<Component>,
        ]),
    {
      // Mounting is a property OF the package, not a separate fact.
      key: "packageType",
      header: "Package",
      className: "whitespace-nowrap",
      cell: (row) => {
        const mounting = row.mountingType ? MOUNTING_LABELS[row.mountingType] : null;
        if (!row.packageType) return mounting ?? dash;
        return (
          <span className="flex flex-col">
            <span>{row.packageType}</span>
            {mounting ? <span className="text-caption text-text-2">{mounting}</span> : null}
          </span>
        );
      },
    },
    ...attributeColumns,
    {
      // formatPlacement already renders "R1 › A › 01" everywhere else; three
      // columns for it here was the table disagreeing with the rest of the app.
      key: "placement",
      header: "Location",
      className: "whitespace-nowrap",
      cell: (row) => formatPlacement(row) ?? dash,
    },
    {
      key: "onHand",
      header: "On hand",
      numeric: true,
      cell: (row) => (
        <span className="flex flex-col items-end">
          <span>{row.onHand.toLocaleString()}</span>
          {row.openBatchCount > 0 ? (
            <span className="text-caption text-text-2">
              {row.openBatchCount} batch{row.openBatchCount === 1 ? "" : "es"}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: "stock",
      header: "Stock",
      cell: (row) => <StockBadge onHand={row.onHand} isLow={row.isLow} />,
    },
    ...(canManage
      ? [
          {
            key: "actions",
            header: "",
            cell: (row: Component) => (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Edit component"
                onClick={() => {
                  setEditing(row);
                  setIsOpen(true);
                }}
              >
                <Pencil />
              </Button>
            ),
          } satisfies TableColumn<Component>,
        ]
      : []),
  ];

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <Muted className="max-w-prose">
          {isCatalogue ? (
            <>
              Every standard part the system knows about, so a BOM can name one
              without typing it first. Give a part a place in the assembly hall,
              or receive a batch of it, and it moves to{" "}
              <strong>Components</strong>.
            </>
          ) : (
            <>
              The parts this site actually handles — anything with stock, a
              place on a shelf, or a product that needs it. On-hand is the sum
              of every batch. Looking for something not here? It is in the{" "}
              <strong>Catalogue</strong>.
            </>
          )}
        </Muted>
        {canManage && !isCatalogue ? (
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setIsPickingFromCatalogue(true);
            }}
          >
            <Plus />
            Add component
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <InputGroup
          label="Search"
          placeholder="SKU, name, value or MPN"
          iconLeft={<Search className="size-4" />}
          value={listQuery.search}
          onValueChange={listQuery.setSearch}
          className="max-w-xs"
        />
        {isCatalogue ? null : (
          <InputGroup
            label="Only low stock"
            type="checkbox"
            value={lowOnly}
            onCheckedChange={(next) => setLowOnly(next === true)}
          />
        )}
      </div>

      {/* One tab per category, each switching the table's columns. A new
          category changes which columns exist, so the page resets with it. */}
      <Tabs
        value={activeCategory?.name ?? ALL}
        onValueChange={(next) => {
          void setCategoryTab(next === ALL ? null : next);
          listQuery.setPage(1);
        }}
      >
        <TabsList>
          <TabsTrigger value={ALL}>All</TabsTrigger>
          {categories.items.map((category) => (
            <TabsTrigger key={category.id} value={category.name}>
              {category.name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Table
        caption={isCatalogue ? "Component catalogue" : "Components in use"}
        columns={columns}
        rows={list.items}
        rowKey={(row) => row.id}
        isLoading={list.isLoading}
        isError={list.isError}
        errorMessage={list.error ?? undefined}
        onRetry={() => void list.refetch()}
        emptyTitle={isCatalogue ? "Nothing in the catalogue matches" : "No components in use yet"}
        emptyDescription={
          isCatalogue
            ? "Try a different category, or search by SKU, value or part number."
            : canManage
              ? "Receive a shipment, give a catalogue part a place on a shelf, or add a component of your own."
              : undefined
        }
        footer={
          list.meta ? (
            <Pagination
              meta={list.meta}
              isLoading={list.isFetching}
              onPageChange={listQuery.setPage}
            />
          ) : null
        }
      />

      {isPickingFromCatalogue ? (
        <AddFromCatalogueModal
          onClose={() => setIsPickingFromCatalogue(false)}
          onUseCustom={() => {
            setIsPickingFromCatalogue(false);
            setEditing(null);
            setIsOpen(true);
          }}
        />
      ) : null}

      <Modal
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.sku}` : "Add a part not in the catalogue"}
        subtitle={
          editing
            ? undefined
            : "Type it only if the catalogue genuinely lacks it — a value typed by hand is one the next person will not find."
        }
        className="sm:max-w-[640px]"
        cancelText="Cancel"
        confirmText={isCreating || isUpdating ? "Saving…" : "Save"}
        isConfirmDisabled={isCreating || isUpdating}
        onConfirm={form.handleSubmit(onSubmit, (invalid) => {
          if (process.env.NODE_ENV !== "production") {
            console.warn("validation failed:", invalid);
          }
        })}
        onCancel={() => form.reset()}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
          {form.formState.errors.root ? (
            <Alert variant="destructive" className="sm:col-span-2">
              <AlertDescription>{form.formState.errors.root.message}</AlertDescription>
            </Alert>
          ) : null}

          {isLocked ? (
            <Alert className="sm:col-span-2">
              <Lock className="size-4" aria-hidden />
              <AlertDescription>
                {editing?.sku} is a system component. What it IS cannot be changed —
                every batch and BOM line already points at this description. Its
                location, part number, reorder level and notes are yours to set; for
                anything else, add your own component.
              </AlertDescription>
            </Alert>
          ) : null}

          <Controller
            control={form.control}
            name="categoryId"
            render={({ field, fieldState }) => (
              <InputGroup
                label="Category"
                type="select"
                required
                placeholder="Pick a category"
                options={categories.items.map((category) => ({
                  value: category.id,
                  label: category.name,
                }))}
                disabled={isLocked}
                value={field.value}
                onValueChange={field.onChange}
                helpText={
                  isLocked
                    ? LOCKED_ON_SYSTEM
                    : editing
                      ? undefined
                      : "The SKU is generated when you save."
                }
                name={field.name}
                error={fieldState.error?.message}
              />
            )}
          />

          <InputGroup
            label="Name"
            required
            disabled={isLocked}
            placeholder="Ceramic capacitor"
            error={form.formState.errors.name?.message}
            {...form.register("name")}
          />
          <InputGroup
            label="Value"
            disabled={isLocked}
            placeholder="100nF"
            helpText={
              isLocked ? LOCKED_ON_SYSTEM : "The rating that distinguishes it within its category."
            }
            error={form.formState.errors.value?.message}
            {...form.register("value")}
          />
          <InputGroup
            label="Package"
            disabled={isLocked}
            placeholder="0402"
            error={form.formState.errors.packageType?.message}
            {...form.register("packageType")}
          />
          <Controller
            control={form.control}
            name="mountingType"
            render={({ field }) => (
              <InputGroup
                label="Mounting type"
                type="select"
                disabled={isLocked}
                placeholder="Not set"
                options={withNotSet(
                  Object.entries(MOUNTING_LABELS).map(([value, label]) => ({ value, label })),
                )}
                value={field.value ?? ""}
                onValueChange={(next) => field.onChange(next === NOT_SET ? null : next)}
                name={field.name}
              />
            )}
          />

          {/* The extra inputs appear and disappear with the category, and a
              control materialising mid-form is easy to miss. Naming the
              category that asked for them makes the change legible. */}
          {categoryFields.length > 0 && formCategoryName ? (
            <div className="flex flex-col gap-1 border-t border-card-line pt-4 sm:col-span-2">
              <H3>
                {formCategoryName}
                <Badge variant="accent" className="ml-2 align-middle">
                  {categoryFields.length}{" "}
                  {categoryFields.length === 1 ? "extra field" : "extra fields"}
                </Badge>
              </H3>
              <Muted>
                These are asked for by {formCategoryName}. Choosing a different
                category changes them.
              </Muted>
            </div>
          ) : null}

          {categoryFields.map((categoryField) => {
            const name = `attributes.${categoryField.key}` as const;
            const label = categoryField.unit
              ? `${categoryField.label} (${categoryField.unit})`
              : categoryField.label;

            return (
              <Controller
                key={`${formCategoryId}-${categoryField.key}`}
                control={form.control}
                name={name}
                // Undefined would fail validation unseen once the category
                // changes and this input is gone.
                defaultValue=""
                render={({ field, fieldState }) => {
                  const choices = (categoryField.options ?? []).map((option) => ({
                    value: option,
                    label: option,
                  }));
                  return (
                    <InputGroup
                      label={label}
                      type={categoryField.type}
                      step={categoryField.type === "number" ? "any" : undefined}
                      required={categoryField.required}
                      disabled={isLocked}
                      options={categoryField.required ? choices : withNotSet(choices)}
                      value={field.value ?? ""}
                      onValueChange={(next) => field.onChange(next === NOT_SET ? "" : next)}
                      name={field.name}
                      error={fieldState.error?.message}
                    />
                  );
                }}
              />
            );
          })}

          <InputGroup
            label="Manufacturer part number"
            error={form.formState.errors.mpn?.message}
            {...form.register("mpn")}
          />
          <InputGroup
            label="Unit"
            required
            disabled={isLocked}
            error={form.formState.errors.unit?.message}
            {...form.register("unit")}
          />
          <InputGroup
            label="Reorder level"
            type="number"
            min={0}
            helpText="Flagged as low at or below this."
            error={form.formState.errors.reorderLevel?.message}
            {...form.register("reorderLevel", { valueAsNumber: true })}
          />
          <section className="flex flex-col gap-3 sm:col-span-2">
            <div className="flex flex-col gap-1">
              <H3>Location in the assembly hall</H3>
              <Muted>Where it sits ready to use. One component per bin.</Muted>
            </div>
            <PlacementFields
              area="ASSEMBLY_HALL"
              value={{ rack: rack ?? "", location: location ?? "", bin: bin ?? "" }}
              onChange={(next) => {
                form.setValue("rack", next.rack);
                form.setValue("location", next.location);
                form.setValue("bin", next.bin);
                form.clearErrors(["rack", "location", "bin"]);
              }}
              error={
                form.formState.errors.rack?.message ??
                form.formState.errors.location?.message ??
                form.formState.errors.bin?.message
              }
            />
          </section>

          <InputGroup
            label="Description"
            type="textarea"
            className="sm:col-span-2"
            error={form.formState.errors.description?.message}
            {...form.register("description")}
          />
        </form>
      </Modal>
    </section>
  );
}

/** "Tolerance 1%, Power rating 0.25 W", in the category's field order. */
function describeAttributes(row: Component, fields: CategoryField[]): string {
  return fields
    .flatMap((field) => {
      const value = row.attributes[field.key];
      if (!value) return [];
      return [`${field.label} ${value}${field.unit ? ` ${field.unit}` : ""}`];
    })
    .join(", ");
}
