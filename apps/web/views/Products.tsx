"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ListTree, Pencil, Plus, Search, TriangleAlert } from "lucide-react";

import {
  createProductSchema,
  useCreateProduct,
  useProducts,
  useUpdateProduct,
  type CreateProductValues,
  type Product,
} from "@/entities/product";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ROUTES } from "@/shared/config/routes";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";
import { toast } from "@/shared/ui/toast";
import { H1, Muted } from "@/shared/ui/typography";
import { useMasterDataQuery } from "@/widgets/master-data";

export default function Products() {
  const router = useRouter();
  const { role } = useAuth();
  // Only ADMIN manages products and BOMs (FRD section 2).
  const canManage = role === "ADMIN";

  const listQuery = useMasterDataQuery();
  const list = useProducts(listQuery.query);
  const { createProduct, isCreating } = useCreateProduct();
  const { updateProduct, isUpdating } = useUpdateProduct();

  const [editing, setEditing] = useState<Product | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<CreateProductValues>({
    resolver: zodResolver(createProductSchema),
    defaultValues: { sku: "", name: "" },
  });

  useEffect(() => {
    form.reset(
      editing
        ? {
            sku: editing.sku,
            name: editing.name,
            description: editing.description ?? undefined,
          }
        : { sku: "", name: "" },
    );
  }, [editing, form]);

  const onSubmit = async (values: CreateProductValues) => {
    try {
      if (editing) {
        // SKU is immutable after creation.
        const { sku: _sku, ...patch } = values;
        await updateProduct({ id: editing.id, ...patch });
        toast.success("Product updated");
        setIsOpen(false);
        setEditing(null);
      } else {
        const product = await createProduct(values);
        toast.success(`${product.sku} added — now give it a bill of materials`);
        setIsOpen(false);
        setEditing(null);
        // A product without a BOM cannot be produced, so the BOM editor is the
        // next step, not an optional detour the user has to go find.
        router.push(`${ROUTES.PRODUCTS}/${product.id}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save";
      if (message.toLowerCase().includes("sku")) {
        form.setError("sku", { message });
        return;
      }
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
                {/* The pencil edits NAME and DESCRIPTION only — it cannot
                    touch the BOM, so the BOM gets its own labelled way in. */}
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
                  onClick={() => {
                    setEditing(row);
                    setIsOpen(true);
                  }}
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <H1 className="text-h3 md:text-h2">Products</H1>
          <Muted>
            What you build. A product needs a bill of materials before a
            production run can start.
          </Muted>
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
            Add product
          </Button>
        ) : null}
      </div>

      <InputGroup
        label="Search"
        placeholder="SKU or name"
        iconLeft={<Search className="size-4" />}
        value={listQuery.search}
        onValueChange={listQuery.setSearch}
        className="max-w-xs"
      />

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
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.sku}` : "Add product"}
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
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <InputGroup
            label="SKU"
            required
            disabled={Boolean(editing)}
            helpText={editing ? "SKU cannot be changed." : undefined}
            error={form.formState.errors.sku?.message}
            {...form.register("sku")}
          />
          <InputGroup
            label="Name"
            required
            error={form.formState.errors.name?.message}
            {...form.register("name")}
          />
          <InputGroup
            label="Description"
            type="textarea"
            error={form.formState.errors.description?.message}
            {...form.register("description")}
          />
        </form>
      </Modal>
    </section>
  );
}
