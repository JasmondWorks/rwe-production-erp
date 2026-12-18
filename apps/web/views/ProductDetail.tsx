"use client";

import { useState } from "react";
import { Printer } from "lucide-react";

import { BomEditor } from "@/features/products/bom-editor";
import { PcbLabelCard, useProduct, type ProductDetail as ProductDetailData } from "@/entities/product";
import { ROUTES } from "@/shared/config/routes";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ErrorStateAlert } from "@/shared/ui/error-alert";
import { Loader } from "@/shared/ui/loader";
import Modal from "@/shared/ui/modal";
import { PageHeader } from "@/shared/ui/page-header";
import { Table, type TableColumn } from "@/shared/ui/Table";
import { H3, Muted } from "@/shared/ui/typography";

/**
 * The PCB label, on demand rather than mounted with the page — it needs no
 * request (every field it shows is already on `product`), but the print
 * dialog firing the instant this page loads would be a surprise.
 */
function PrintLabelModal({
  product,
  onClose,
}: {
  product: ProductDetailData;
  onClose: () => void;
}) {
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Label for ${product.sku}`}
      className="sm:max-w-[420px]"
      confirmText="Done"
      onConfirm={onClose}
    >
      <div className="flex flex-col gap-4">
        <Alert className="print:hidden">
          <AlertDescription>
            <Muted>
              What is printed comes from this product&apos;s PCB label text —
              edit the product to change it.
            </Muted>
          </AlertDescription>
        </Alert>
        <div className="flex justify-end print:hidden">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer />
            Print label
          </Button>
        </div>
        <PcbLabelCard product={product} />
      </div>
    </Modal>
  );
}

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
  const [isPrinting, setIsPrinting] = useState(false);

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
          <div className="flex items-center gap-2">
            {product.baseProductSku ? (
              <Badge variant="accent">Variant of {product.baseProductSku}</Badge>
            ) : null}
            {product.isActive ? null : <Badge variant="secondary">Inactive</Badge>}
          </div>
        }
        actions={
          <Button variant="outline" size="sm" onClick={() => setIsPrinting(true)}>
            <Printer />
            Print PCB label
          </Button>
        }
      />

      {isPrinting ? (
        <PrintLabelModal product={product} onClose={() => setIsPrinting(false)} />
      ) : null}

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
