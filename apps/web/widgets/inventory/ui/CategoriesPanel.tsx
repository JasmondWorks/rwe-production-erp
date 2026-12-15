"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  categoryHooks,
  createCategorySchema,
  type Category,
  type CreateCategoryValues,
} from "@/entities/category";
import { useAuth } from "@/shared/auth/AuthProvider";
import { InputGroup } from "@/shared/ui/input-group";
import { toast } from "@/shared/ui/toast";
import type { TableColumn } from "@/shared/ui/Table";
import {
  MasterDataTable,
  useMasterDataModal,
  useMasterDataQuery,
} from "@/widgets/master-data";

import { CategoryFieldsEditor } from "./CategoryFieldsEditor";

const columns: readonly TableColumn<Category>[] = [
  { key: "name", header: "Category", cell: (row) => row.name },
  {
    key: "description",
    header: "Description",
    cell: (row) => row.description ?? <span className="text-text-3">—</span>,
  },
  {
    key: "fields",
    header: "Component fields",
    cell: (row) =>
      row.fields.map((field) => field.label).join(", ") || (
        <span className="text-text-3">—</span>
      ),
  },
  {
    key: "componentCount",
    header: "Components",
    numeric: true,
    cell: (row) => row.componentCount.toLocaleString(),
  },
];

/** Categories group components by kind; a component is a type and value within one. */
export function CategoriesPanel() {
  const { role } = useAuth();
  const canManage = role === "ADMIN" || role === "STORE";

  const listQuery = useMasterDataQuery();
  const list = categoryHooks.useGetAll(listQuery.query);
  const { create, isCreating } = categoryHooks.useCreate();
  const { update, isUpdating } = categoryHooks.useUpdate();
  const modal = useMasterDataModal<Category>();

  const form = useForm<CreateCategoryValues>({
    resolver: zodResolver(createCategorySchema),
    defaultValues: { name: "", fields: [] },
  });

  useEffect(() => {
    form.reset(
      modal.editing
        ? {
            name: modal.editing.name,
            description: modal.editing.description ?? undefined,
            fields: modal.editing.fields,
          }
        : { name: "", fields: [] },
    );
  }, [modal.editing, form]);

  const onSubmit = async (values: CreateCategoryValues) => {
    try {
      if (modal.editing) {
        await update({ id: modal.editing.id, ...values });
        toast.success("Category updated");
      } else {
        await create(values);
        toast.success("Category added");
      }
      modal.close();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save";
      if (message.toLowerCase().includes("already exists")) {
        form.setError("name", { message });
        return;
      }
      form.setError("root", { message });
    }
  };

  return (
    <MasterDataTable
      asPanel
      title="Categories"
      description="Capacitors, resistors, semiconductors. A component is a specific type and value inside a category."
      noun="category"
      rows={list.items}
      meta={list.meta}
      isLoading={list.isLoading}
      isFetching={list.isFetching}
      isError={list.isError}
      error={list.error}
      onRetry={() => void list.refetch()}
      search={listQuery.search}
      onSearchChange={listQuery.setSearch}
      onPageChange={listQuery.setPage}
      columns={columns}
      canManage={canManage}
      form={form}
      isSubmitting={isCreating || isUpdating}
      onSubmit={onSubmit}
      onEdit={modal.openEdit}
      onCreate={modal.openCreate}
      editing={modal.editing}
      onCloseModal={modal.close}
      isModalOpen={modal.isModalOpen}
      formFields={
        <>
          <InputGroup
            label="Name"
            placeholder="e.g. Capacitors"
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
            name="fields"
            render={({ field, fieldState }) => (
              <CategoryFieldsEditor
                value={field.value ?? []}
                onChange={field.onChange}
                error={
                  fieldState.error
                    ? "Every field needs its own name, and every list needs a choice."
                    : undefined
                }
              />
            )}
          />
        </>
      }
    />
  );
}
