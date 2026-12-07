"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  createDistributorSchema,
  distributorHooks,
  type CreateDistributorValues,
  type Distributor,
} from "@/entities/distributor";
import { useAuth } from "@/shared/auth/AuthProvider";
import { InputGroup } from "@/shared/ui/input-group";
import { toast } from "@/shared/ui/toast";
import type { TableColumn } from "@/shared/ui/Table";
import {
  MasterDataTable,
  useMasterDataModal,
  useMasterDataQuery,
} from "@/widgets/master-data";

const columns: readonly TableColumn<Distributor>[] = [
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

export default function Distributors() {
  const { role } = useAuth();
  const canManage = role === "ADMIN" || role === "STORE";

  const listQuery = useMasterDataQuery();
  const list = distributorHooks.useGetAll(listQuery.query);
  const { create, isCreating } = distributorHooks.useCreate();
  const { update, isUpdating } = distributorHooks.useUpdate();
  const modal = useMasterDataModal<Distributor>();

  const form = useForm<CreateDistributorValues>({
    resolver: zodResolver(createDistributorSchema),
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

  const onSubmit = async (values: CreateDistributorValues) => {
    try {
      if (modal.editing) {
        await update({ id: modal.editing.id, ...values });
        toast.success("Distributor updated");
      } else {
        await create(values);
        toast.success("Distributor added");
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
      title="Distributors"
      description="Who receives finished products. Shipments reference the sub-batch code printed on the units."
      noun="distributor"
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
