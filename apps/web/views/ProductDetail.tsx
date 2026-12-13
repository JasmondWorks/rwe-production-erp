"use client";

import { BomEditor } from "@/features/products/bom-editor";
import { useProduct } from "@/entities/product";
import { ROUTES } from "@/shared/config/routes";
import { Badge } from "@/shared/ui/badge";
import { Card } from "@/shared/ui/card";
import { ErrorStateAlert } from "@/shared/ui/error-alert";
import { Loader } from "@/shared/ui/loader";
import { PageHeader } from "@/shared/ui/page-header";
import { Table, type TableColumn } from "@/shared/ui/Table";
import { H3, Muted } from "@/shared/ui/typography";

interface BomRow {
  componentId: string;
  sku: string;
  name: string;
  value: string | null;
  qtyPerUnit: number;
  onHand: number;
  unitsAvailable: number;
}

const readOnlyColumns: readonly TableColumn<BomRow>[] = [
  {
    key: "sku",
    header: "Component",
    cell: (row) => (
      <span className="flex flex-col">
        <span className="font-mono text-caption text-text-2">{row.sku}</span>
        <span>
          {row.name}
          {row.value ? ` ${row.value}` : ""}
        </span>
      </span>
    ),
  },
  {
    key: "qtyPerUnit",
    header: "Per unit",
    numeric: true,
    cell: (row) => row.qtyPerUnit.toLocaleString(),
  },
  {
    key: "onHand",
    header: "On hand",
    numeric: true,
    cell: (row) => row.onHand.toLocaleString(),
  },
  {
    key: "unitsAvailable",
    header: "Covers",
    numeric: true,
    cell: (row) => `${row.unitsAvailable.toLocaleString()} units`,
  },
];

export default function ProductDetail({
  productId,
  canManage,
}: {
  productId: string;
  canManage: boolean;
}) {
  const { product, isLoading, isError, error } = useProduct(productId);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="size-7" />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <ErrorStateAlert title="Could not load this product" message={error} />
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        backHref={ROUTES.PRODUCTS}
        backLabel="All products"
        title={product.sku}
        titleClassName="font-mono tracking-tight"
        description={product.name}
        badge={
          product.isActive ? null : <Badge variant="secondary">Inactive</Badge>
        }
      />

      <Card className="gap-1.5 border-l-4 border-l-accent p-5">
        <span className="text-caption font-medium text-text-2">
          Buildable from total stock across every batch (advisory only)
        </span>
        <span className="numeric text-[28px] font-bold leading-tight tracking-tight text-text-1">
          {product.buildableUnits ?? "—"}
        </span>
        <Muted>
          A production run draws from one chosen batch per component, so the
          number a run can actually reach may be lower.
        </Muted>
      </Card>

      {canManage ? (
        <BomEditor product={product} />
      ) : (
        <div className="flex flex-col gap-2">
          <H3>Bill of materials</H3>
          <Table
            caption={`BOM for ${product.sku}`}
            columns={readOnlyColumns}
            rows={product.bom}
            rowKey={(row) => row.componentId}
            emptyTitle="No BOM defined"
            emptyDescription="An administrator must define one before a run can start."
          />
        </div>
      )}
    </section>
  );
}
