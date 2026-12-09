"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { BomEditor } from "@/features/products/bom-editor";
import { useProduct } from "@/entities/product";
import { ROUTES } from "@/shared/config/routes";
import { Badge } from "@/shared/ui/badge";
import { Card } from "@/shared/ui/card";
import { ErrorStateAlert } from "@/shared/ui/error-alert";
import { Loader } from "@/shared/ui/loader";
import { Table, type TableColumn } from "@/shared/ui/Table";
import { H1, H3, Muted } from "@/shared/ui/typography";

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
    return <ErrorStateAlert title="Could not load this product" message={error} />;
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <Link
          href={ROUTES.PRODUCTS}
          className="inline-flex items-center gap-1 text-caption text-text-2 hover:text-text-1"
        >
          <ChevronLeft className="size-3.5" />
          All products
        </Link>
        <div className="mt-2 flex items-center gap-2">
          <H1 className="font-mono text-h3 tracking-tight md:text-h2">{product.sku}</H1>
          {product.isActive ? null : <Badge variant="secondary">Inactive</Badge>}
        </div>
        <Muted>{product.name}</Muted>
      </div>

      <Card className="gap-1">
        <Muted>
          Buildable from total stock across every bag — advisory only
        </Muted>
        <span className="numeric text-h3 text-text-1">
          {product.buildableUnits ?? "—"}
        </span>
        <Muted>
          A production run draws from ONE chosen bag per component, so the number
          a run can actually reach is lower.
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
