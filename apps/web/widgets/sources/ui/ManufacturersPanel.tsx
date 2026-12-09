"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  createManufacturerSchema,
  manufacturerHooks,
  type CreateManufacturerValues,
  type Manufacturer,
} from "@/entities/manufacturer";
import { useAuth } from "@/shared/auth/AuthProvider";
import { InputGroup } from "@/shared/ui/input-group";
import { toast } from "@/shared/ui/toast";
import type { TableColumn } from "@/shared/ui/Table";
import {
  MasterDataTable,
  useMasterDataModal,
  useMasterDataQuery,
} from "@/widgets/master-data";

const columns: readonly TableColumn<Manufacturer>[] = [
  { key: "name", header: "Name", cell: (row) => row.name },
  {
    key: "website",
    header: "Website",
    cell: (row) =>
      row.website ? (
        <span className="text-text-2">{row.website.replace(/^https?:\/\//, "")}</span>
      ) : (
        <span className="text-text-3">—</span>
      ),
  },
  {
    key: "contactName",
    header: "Contact",
    cell: (row) => row.contactName ?? <span className="text-text-3">—</span>,
  },
  {
    key: "batchCount",
    header: "Batches",
    numeric: true,
    cell: (row) => row.batchCount.toLocaleString(),
  },
];

/**
 * Manufacturers exist as entities so a finished unit can be traced back to who
 * made its parts — they are never typed free-hand on a delivery.
 */
export function ManufacturersPanel() {
  const { role } = useAuth();
  const canManage = role === "ADMIN" || role === "STORE";

  const listQuery = useMasterDataQuery();
  const list = manufacturerHooks.useGetAll(listQuery.query);
  const { create, isCreating } = manufacturerHooks.useCreate();
  const { update, isUpdating } = manufacturerHooks.useUpdate();
  const modal = useMasterDataModal<Manufacturer>();

  const form = useForm<CreateManufacturerValues>({
    resolver: zodResolver(createManufacturerSchema),
    defaultValues: { name: "" },
  });

  // Seed the form when the pencil opens an existing row.
  useEffect(() => {
    if (modal.editing) {
      form.reset({
        name: modal.editing.name,
        website: modal.editing.website ?? undefined,
        contactName: modal.editing.contactName ?? undefined,
        email: modal.editing.email ?? undefined,
        phone: modal.editing.phone ?? undefined,
        notes: modal.editing.notes ?? undefined,
      });
    } else {
      form.reset({ name: "" });
    }
  }, [modal.editing, form]);

  const onSubmit = async (values: CreateManufacturerValues) => {
    try {
      if (modal.editing) {
        await update({ id: modal.editing.id, ...values });
        toast.success("Manufacturer updated");
      } else {
        await create(values);
        toast.success("Manufacturer added");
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
      title="Manufacturers"
      description="Who made the part. Distinct from the supplier you bought it from — both are recorded on every batch."
      noun="manufacturer"
      searchHint="Type a manufacturer name or contact"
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
            error={form.formState.errors.name?.message}
            {...form.register("name")}
          />
          <InputGroup
            label="Website"
            placeholder="https://…"
            error={form.formState.errors.website?.message}
            {...form.register("website")}
          />
          <InputGroup
            label="Contact name"
            error={form.formState.errors.contactName?.message}
            {...form.register("contactName")}
          />
          <InputGroup
            label="Email"
            type="email"
            error={form.formState.errors.email?.message}
            {...form.register("email")}
          />
          <InputGroup
            label="Phone"
            error={form.formState.errors.phone?.message}
            {...form.register("phone")}
          />
          <InputGroup
            label="Notes"
            type="textarea"
            error={form.formState.errors.notes?.message}
            {...form.register("notes")}
          />
        </>
      }
    />
  );
}
