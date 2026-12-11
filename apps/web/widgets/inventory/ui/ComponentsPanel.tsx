"use client";

import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Pencil, Plus, Search } from "lucide-react";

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
import { useAuth } from "@/shared/auth/AuthProvider";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";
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

/**
 * The CATALOGUE half of Inventory: what a component IS, independent of how
 * many are on the shelf.
 *
 * On-hand and the low flag are derived from the batches, so this panel never
 * stores a quantity — it reports what the ledger says.
 */
export function ComponentsPanel() {
  const { role } = useAuth();
  const canManage = role === "ADMIN" || role === "STORE";

  const listQuery = useMasterDataQuery();
  const [lowOnly, setLowOnly] = useState(false);
  const [categoryId, setCategoryId] = useState("");

  const list = componentHooks.useGetAll({
    ...listQuery.query,
    lowStock: lowOnly ? "true" : undefined,
    categoryId: categoryId || undefined,
    sort: "sku",
  });

  const categories = categoryHooks.useGetAll({ isActive: "true", limit: 100 });
  const { create, isCreating } = componentHooks.useCreate();
  const { update, isUpdating } = componentHooks.useUpdate();

  const [editing, setEditing] = useState<Component | null>(null);
  const [isOpen, setIsOpen] = useState(false);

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

  const columns: readonly TableColumn<Component>[] = [
    {
      key: "sku",
      header: "SKU",
      cell: (row) => <span className="font-mono text-caption">{row.sku}</span>,
    },
    {
      key: "name",
      header: "Name",
      cell: (row) => row.name,
    },
    { key: "value", header: "Value", cell: (row) => row.value || dash },
    { key: "category", header: "Category", cell: (row) => row.category.name },
    {
      key: "packageType",
      header: "Package",
      cell: (row) => row.packageType || dash,
    },
    {
      key: "mountingType",
      header: "Mounting",
      className: "whitespace-nowrap",
      cell: (row) => (row.mountingType ? MOUNTING_LABELS[row.mountingType] : dash),
    },
    {
      key: "attributes",
      header: "Properties",
      cell: (row) => describeAttributes(row, fieldsOf(row.category.id)) || dash,
    },
    { key: "rack", header: "Rack", cell: (row) => row.rack ?? dash },
    { key: "location", header: "Location", cell: (row) => row.location ?? dash },
    { key: "bin", header: "Bin", cell: (row) => row.bin ?? dash },
    {
      key: "onHand",
      header: "On hand",
      numeric: true,
      cell: (row) => row.onHand.toLocaleString(),
    },
    {
      key: "openBatchCount",
      header: "Batches",
      numeric: true,
      cell: (row) => row.openBatchCount.toLocaleString(),
    },
    {
      key: "reorderLevel",
      header: "Reorder at",
      numeric: true,
      cell: (row) => row.reorderLevel.toLocaleString(),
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

  const categoryOptions = [
    { value: "", label: "All categories" },
    ...categories.items.map((category) => ({ value: category.id, label: category.name })),
  ];

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <Muted className="max-w-prose">
          A component is a specific type and value within a category. On-hand is
          the sum of every batch on the shelf.
        </Muted>
        {canManage ? (
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setIsOpen(true);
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
        <InputGroup
          label="Category"
          type="select"
          options={categoryOptions}
          value={categoryId}
          onValueChange={setCategoryId}
          className="max-w-[14rem]"
        />
        <InputGroup
          label="Only low stock"
          type="checkbox"
          value={lowOnly}
          onCheckedChange={(next) => setLowOnly(next === true)}
        />
      </div>

      <Table
        caption="Components"
        columns={columns}
        rows={list.items}
        rowKey={(row) => row.id}
        isLoading={list.isLoading}
        isError={list.isError}
        errorMessage={list.error ?? undefined}
        onRetry={() => void list.refetch()}
        emptyTitle="No components match"
        emptyDescription={
          canManage ? "Add a component, then receive a shipment of it into inventory." : undefined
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

      <Modal
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.sku}` : "Add component"}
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
                value={field.value}
                onValueChange={field.onChange}
                helpText={editing ? undefined : "The SKU is generated when you save."}
                name={field.name}
                error={fieldState.error?.message}
              />
            )}
          />

          <InputGroup
            label="Name"
            required
            placeholder="Ceramic capacitor"
            error={form.formState.errors.name?.message}
            {...form.register("name")}
          />
          <InputGroup
            label="Value"
            placeholder="100nF"
            helpText="The rating that distinguishes it within its category."
            error={form.formState.errors.value?.message}
            {...form.register("value")}
          />
          <InputGroup
            label="Package"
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
