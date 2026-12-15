"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  createSupplierSchema,
  supplierHooks,
  type CreateSupplierValues,
  type Supplier,
} from "@/entities/supplier";
import { useAuth } from "@/shared/auth/AuthProvider";
import { InputGroup } from "@/shared/ui/input-group";
import { toast } from "@/shared/ui/toast";
import type { TableColumn } from "@/shared/ui/Table";
import {
  MasterDataTable,
  useMasterDataModal,
  useMasterDataQuery,
} from "@/widgets/master-data";

const columns: readonly TableColumn<Supplier>[] = [
  { key: "name", header: "Name", cell: (row) => row.name },
  {
    key: "contactName",
    header: "Contact",
    cell: (row) => row.contactName ?? <span className="text-text-3">—</span>,
  },
  {
    key: "email",
    header: "Email",
    cell: (row) =>
      row.email ? <span className="text-text-2">{row.email}</span> : <span className="text-text-3">—</span>,
  },
  {
    key: "phone",
    header: "Phone",
    cell: (row) => row.phone ?? <span className="text-text-3">—</span>,
  },
];

export function SuppliersPanel() {
  const { role } = useAuth();
  const canManage = role === "ADMIN" || role === "STORE";

  const listQuery = useMasterDataQuery();
  const list = supplierHooks.useGetAll(listQuery.query);
  const { create, isCreating } = supplierHooks.useCreate();
  const { update, isUpdating } = supplierHooks.useUpdate();
  const modal = useMasterDataModal<Supplier>();

  const form = useForm<CreateSupplierValues>({
    resolver: zodResolver(createSupplierSchema),
    defaultValues: { name: "" },
  });

  useEffect(() => {
    form.reset(
      modal.editing
        ? {
            name: modal.editing.name,
            contactName: modal.editing.contactName ?? undefined,
            email: modal.editing.email ?? undefined,
            phone: modal.editing.phone ?? undefined,
            address: modal.editing.address ?? undefined,
            notes: modal.editing.notes ?? undefined,
          }
        : { name: "" },
    );
  }, [modal.editing, form]);

  const onSubmit = async (values: CreateSupplierValues) => {
    try {
      if (modal.editing) {
        await update({ id: modal.editing.id, ...values });
        toast.success("Supplier updated");
      } else {
        await create(values);
        toast.success("Supplier added");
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
      title="Suppliers"
      description="Who you buy components from — recorded on every batch alongside the manufacturer who made it."
      noun="supplier"
      searchHint="Type a supplier name, contact or email"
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
          <InputGroup label="Name" error={form.formState.errors.name?.message} {...form.register("name")} />
          <InputGroup label="Contact name" error={form.formState.errors.contactName?.message} {...form.register("contactName")} />
          <InputGroup label="Email" type="email" error={form.formState.errors.email?.message} {...form.register("email")} />
          <InputGroup label="Phone" error={form.formState.errors.phone?.message} {...form.register("phone")} />
          <InputGroup label="Address" type="textarea" error={form.formState.errors.address?.message} {...form.register("address")} />
          <InputGroup label="Notes" type="textarea" error={form.formState.errors.notes?.message} {...form.register("notes")} />
        </>
      }
    />
  );
}
