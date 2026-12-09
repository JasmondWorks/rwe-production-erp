"use client";

import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Pencil, Plus, Search } from "lucide-react";

import { categoryHooks } from "@/entities/category";
import {
  componentHooks,
  createComponentSchema,
  StockBadge,
  type Component,
  type CreateComponentValues,
} from "@/entities/component";
import { useAuth } from "@/shared/auth/AuthProvider";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";
import { toast } from "@/shared/ui/toast";
import { Muted } from "@/shared/ui/typography";
import { useMasterDataQuery } from "@/widgets/master-data";

/**
 * `unit` and `reorderLevel` carry .default(), so the schema's input and output
 * types differ. React Hook Form's third generic is for exactly this: the form
 * holds the input shape, and handleSubmit hands the resolver's output to the
 * submit handler — which is what the API expects.
 */
type ComponentFormValues = z.input<typeof createComponentSchema>;

/**
 * The CATALOGUE half of Inventory: what a component IS, independent of how
 * many are on the shelf.
 *
 * On-hand and the low flag are derived from the bags, so this panel never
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
    defaultValues: { sku: "", categoryId: "", name: "", unit: "pcs", reorderLevel: 0 },
  });

  useEffect(() => {
    form.reset(
      editing
        ? {
            sku: editing.sku,
            categoryId: editing.category.id,
            name: editing.name,
            value: editing.value ?? undefined,
            packageType: editing.packageType ?? undefined,
            mpn: editing.mpn ?? undefined,
            description: editing.description ?? undefined,
            unit: editing.unit,
            reorderLevel: editing.reorderLevel,
          }
        : { sku: "", categoryId: "", name: "", unit: "pcs", reorderLevel: 0 },
    );
  }, [editing, form]);

  const onSubmit = async (values: CreateComponentValues) => {
    try {
      if (editing) {
        // SKU is immutable after creation, so it is never sent on update.
        const { sku: _sku, ...patch } = values;
        await update({ id: editing.id, ...patch });
        toast.success("Component updated");
      } else {
        await create(values);
        toast.success("Component added");
      }
      setIsOpen(false);
      setEditing(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save";
      if (message.toLowerCase().includes("sku")) {
        form.setError("sku", { message });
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
      header: "Component",
      cell: (row) => (
        <span className="flex flex-col">
          <span>{row.name}</span>
          {row.value ? <Muted>{row.value}</Muted> : null}
        </span>
      ),
    },
    { key: "category", header: "Category", cell: (row) => row.category.name },
    {
      key: "packageType",
      header: "Package",
      cell: (row) => row.packageType ?? <span className="text-text-3">—</span>,
    },
    {
      key: "onHand",
      header: "On hand",
      numeric: true,
      cell: (row) => row.onHand.toLocaleString(),
    },
    {
      key: "openBatchCount",
      header: "Bags",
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
    <section className="flex flex-col gap-5">
      <Muted className="max-w-prose">
        A component is a specific type and value within a category. On-hand is
        the sum of every bag on the shelf.
      </Muted>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <InputGroup
            label="Search components"
            placeholder="Type a SKU, name, value or MPN"
            iconLeft={<Search className="size-4" />}
            value={listQuery.search}
            onValueChange={listQuery.setSearch}
            className="w-full sm:w-64"
          />
          <InputGroup
            label="Category"
            placeholder="All categories"
            type="select"
            options={categoryOptions}
            value={categoryId}
            onValueChange={setCategoryId}
            className="w-full sm:w-44"
          />
          <InputGroup
            label="Only low stock"
            type="checkbox"
            value={lowOnly}
            onCheckedChange={(next) => setLowOnly(next === true)}
            className="h-10 justify-center"
          />
        </div>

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
          canManage ? "Add a component, then log a bag of it into inventory." : undefined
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
          <InputGroup
            label="SKU"
            required
            disabled={Boolean(editing)}
            helpText={editing ? "SKU cannot be changed." : "2–40 characters, upper case."}
            error={form.formState.errors.sku?.message}
            {...form.register("sku")}
          />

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
                name={field.name}
                error={fieldState.error?.message}
              />
            )}
          />

          <InputGroup
            label="Name"
            required
            placeholder="e.g. Ceramic capacitor"
            error={form.formState.errors.name?.message}
            {...form.register("name")}
          />
          <InputGroup
            label="Value"
            placeholder="e.g. 100nF"
            helpText="The rating that distinguishes it within its category."
            error={form.formState.errors.value?.message}
            {...form.register("value")}
          />
          <InputGroup
            label="Package"
            placeholder="e.g. 0402"
            error={form.formState.errors.packageType?.message}
            {...form.register("packageType")}
          />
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
