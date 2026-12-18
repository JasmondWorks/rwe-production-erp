"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQueryState } from "nuqs";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ListTree, Pencil, Plus, Search, TriangleAlert } from "lucide-react";

import {
  updateProductSchema,
  useProductModels,
  useProducts,
  useUpdateProduct,
  type Product,
  type UpdateProductValues,
} from "@/entities/product";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ROUTES } from "@/shared/config/routes";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";
import { PageHeader } from "@/shared/ui/page-header";
import { toast } from "@/shared/ui/toast";
import { useMasterDataQuery } from "@/widgets/master-data";

export default function Products() {
  const { role } = useAuth();
  // Only ADMIN manages products and BOMs (FRD section 2).
  const canManage = role === "ADMIN";

  // Filters by exact model, so every product sharing that model shows
  // together. Lives in the URL alongside search/page so a filtered view
  // survives a refresh or travels in a link.
  const [model, setModel] = useQueryState("model", { defaultValue: "" });
  const listQuery = useMasterDataQuery();
  const list = useProducts({ ...listQuery.query, model: model === "" ? undefined : model });
  const { models } = useProductModels();
  const { updateProduct, isUpdating } = useUpdateProduct();

  const [editing, setEditing] = useState<Product | null>(null);

  const form = useForm<UpdateProductValues>({
    resolver: zodResolver(updateProductSchema),
  });

  useEffect(() => {
    if (!editing) return;
    form.reset({
      name: editing.name,
      description: editing.description ?? undefined,
      model: editing.model ?? undefined,
      pcbLabelText: editing.pcbLabelText ?? undefined,
    });
  }, [editing, form]);

  const onSubmit = async (values: UpdateProductValues) => {
    if (!editing) return;
    try {
      await updateProduct({ id: editing.id, ...values });
      toast.success("Product updated");
      setEditing(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save";
      form.setError("root", { message });
    }
  };

  const columns: readonly TableColumn<Product>[] = [
    {
      key: "sku",
      header: "SKU",
      cell: (row) => (
        <Link
          href={`${ROUTES.PRODUCTS}/${row.id}`}
          className="font-mono text-caption text-accent underline-offset-4 hover:underline"
        >
          {row.sku}
        </Link>
      ),
    },
    { key: "name", header: "Product", cell: (row) => row.name },
    {
      key: "model",
      header: "Model",
      cell: (row) =>
        row.model ? (
          <Badge variant="secondary">{row.model}</Badge>
        ) : (
          <span className="text-text-3">—</span>
        ),
    },
    {
      key: "bomItemCount",
      header: "BOM lines",
      numeric: true,
      cell: (row) =>
        row.bomItemCount === 0 ? (
          <Badge variant="warning">
            <TriangleAlert />
            No BOM
          </Badge>
        ) : (
          row.bomItemCount.toLocaleString()
        ),
    },
    {
      key: "isActive",
      header: "Status",
      cell: (row) =>
        row.isActive ? <Badge>Active</Badge> : <Badge variant="secondary">Inactive</Badge>,
    },
    ...(canManage
      ? [
          {
            key: "actions",
            header: "",
            cell: (row: Product) => (
              <div className="flex items-center justify-end gap-1">
                {/* The pencil edits NAME, DESCRIPTION, MODEL and PCB label
                    text only — it cannot touch the BOM, so the BOM gets its
                    own labelled way in. */}
                <Button asChild variant="outline" size="sm">
                  <Link href={`${ROUTES.PRODUCTS}/${row.id}`}>
                    <ListTree />
                    {row.bomItemCount > 0 ? "Edit BOM" : "Add BOM"}
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Rename ${row.sku}`}
                  title="Edit name and description"
                  onClick={() => setEditing(row)}
                >
                  <Pencil />
                </Button>
              </div>
            ),
          } satisfies TableColumn<Product>,
        ]
      : []),
  ];

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Products Catalogue"
        description="What you build. A product needs a bill of materials before a production run can start."
        actions={
          canManage ? (
            <Button asChild size="sm">
              <Link href={`${ROUTES.PRODUCTS}/new`}>
                <Plus />
                Add to catalogue
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <InputGroup
          label="Search"
          placeholder="SKU or name"
          iconLeft={<Search className="size-4" />}
          value={listQuery.search}
          onValueChange={listQuery.setSearch}
          className="max-w-xs"
        />
        <InputGroup
          label="Model"
          type="select"
          placeholder="All models"
          options={[
            { value: "", label: "All models" },
            ...models.map((item) => ({ value: item, label: item })),
          ]}
          value={model}
          onValueChange={(next) => void setModel(next === "" ? null : next)}
          className="max-w-56"
        />
      </div>

      <Table
        caption="Products"
        columns={columns}
        rows={list.products}
        rowKey={(row) => row.id}
        isLoading={list.isLoading}
        isError={list.isError}
        errorMessage={list.error ?? undefined}
        onRetry={() => void list.refetch()}
        emptyTitle="No products yet"
        emptyDescription={canManage ? "Add a product, then define its BOM." : undefined}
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
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.sku}` : ""}
        cancelText="Cancel"
        confirmText={isUpdating ? "Saving…" : "Save"}
        isConfirmDisabled={isUpdating}
        onConfirm={form.handleSubmit(onSubmit, (invalid) => {
          if (process.env.NODE_ENV !== "production") {
            console.warn("validation failed:", invalid);
          }
        })}
        onCancel={() => form.reset()}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <InputGroup
            label="Name"
            error={form.formState.errors.name?.message}
            {...form.register("name")}
          />
          <InputGroup
            label="Description"
            type="textarea"
            error={form.formState.errors.description?.message}
            {...form.register("description")}
          />
          <Controller
            control={form.control}
            name="model"
            render={({ field }) => (
              <InputGroup
                label="Model"
                type="combobox"
                helpText="Products sharing a model are associated with each other — pick an existing one or type a new name."
                options={models.map((item) => ({ value: item, label: item }))}
                value={field.value ?? ""}
                onValueChange={(next) => field.onChange(next === "" ? undefined : next)}
                error={form.formState.errors.model?.message}
              />
            )}
          />
          <InputGroup
            label="PCB label text"
            type="textarea"
            helpText="What gets printed on the board's own label — silkscreen text, revision, whatever the assembler needs. Leave blank to print just the SKU and name."
            error={form.formState.errors.pcbLabelText?.message}
            {...form.register("pcbLabelText")}
          />
        </form>
      </Modal>
    </section>
  );
}
