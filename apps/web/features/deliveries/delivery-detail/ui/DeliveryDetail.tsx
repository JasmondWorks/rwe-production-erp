"use client";

import { Printer } from "lucide-react";

import { BatchCodeTag } from "@/entities/component-batch";
import { useDelivery } from "@/entities/delivery";
import { formatDate, formatDateTime } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Loader } from "@/shared/ui/loader";
import { Table, type TableColumn } from "@/shared/ui/Table";
import { H1, H3, Muted, P } from "@/shared/ui/typography";
import { ErrorStateAlert } from "@/shared/ui/error-alert";

interface BagRow {
  id: string;
  code: string;
  sku: string;
  name: string;
  unit: string;
  manufacturer: string;
  lotRef: string | null;
  qtyReceived: number;
  qtyRemaining: number;
  isExhausted: boolean;
}

const columns: readonly TableColumn<BagRow>[] = [
  { key: "code", header: "Bag", cell: (row) => <BatchCodeTag code={row.code} /> },
  {
    key: "component",
    header: "Component",
    cell: (row) => (
      <span className="flex flex-col">
        <span className="font-mono text-caption text-text-2">{row.sku}</span>
        <span>{row.name}</span>
      </span>
    ),
  },
  { key: "manufacturer", header: "Made by", cell: (row) => row.manufacturer },
  {
    key: "lotRef",
    header: "Lot",
    cell: (row) =>
      row.lotRef ? (
        <span className="font-mono text-caption">{row.lotRef}</span>
      ) : (
        <span className="text-text-3">—</span>
      ),
  },
  {
    key: "qtyReceived",
    header: "Received",
    numeric: true,
    cell: (row) => row.qtyReceived.toLocaleString(),
  },
  {
    key: "qtyRemaining",
    header: "Remaining",
    numeric: true,
    cell: (row) => row.qtyRemaining.toLocaleString(),
  },
  {
    key: "status",
    header: "",
    cell: (row) =>
      row.isExhausted ? <Badge variant="secondary">Empty</Badge> : <Badge>In stock</Badge>,
  },
];

export function DeliveryDetail({ deliveryId }: { deliveryId: string }) {
  const { delivery, isLoading, isError, error } = useDelivery(deliveryId);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="size-7" />
      </div>
    );
  }

  if (isError || !delivery) {
    return <ErrorStateAlert title="Could not load this delivery" message={error} />;
  }

  const rows: BagRow[] = delivery.batches.map((bag) => ({
    id: bag.id,
    code: bag.code,
    sku: bag.component.sku,
    name: bag.component.value
      ? `${bag.component.name} ${bag.component.value}`
      : bag.component.name,
    unit: bag.component.unit,
    manufacturer: bag.manufacturer.name,
    lotRef: bag.lotRef,
    qtyReceived: bag.qtyReceived,
    qtyRemaining: bag.qtyRemaining,
    isExhausted: bag.isExhausted,
  }));

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <H1 className="font-mono text-card-title">{delivery.code}</H1>
          <Muted>
            {delivery.supplier.name}
            {delivery.reference ? ` · ${delivery.reference}` : ""}
          </Muted>
        </div>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer />
          Reprint labels
        </Button>
      </div>

      <Card>
        <H3>The arrival</H3>
        <dl className="grid gap-x-6 gap-y-2 text-body-sm sm:grid-cols-[auto_1fr_auto_1fr]">
          <dt className="text-text-3">Departed</dt>
          <dd>{delivery.departureDate ? formatDate(delivery.departureDate) : "—"}</dd>
          <dt className="text-text-3">Arrived</dt>
          <dd>{formatDate(delivery.arrivalDate)}</dd>
          <dt className="text-text-3">Bags</dt>
          <dd className="numeric">{delivery.batchCount}</dd>
          <dt className="text-text-3">Total quantity</dt>
          <dd className="numeric">{delivery.totalQty.toLocaleString()}</dd>
          <dt className="text-text-3">Recorded by</dt>
          <dd>{delivery.createdBy.name}</dd>
          <dt className="text-text-3">Recorded at</dt>
          <dd>{formatDateTime(delivery.createdAt)}</dd>
        </dl>
        {delivery.note ? <P className="mt-2">{delivery.note}</P> : null}
      </Card>

      <div className="flex flex-col gap-2">
        <H3>Bags</H3>
        <Muted>
          Each code is printed and attached to its bag. Production selects bags
          by these codes.
        </Muted>
        <Table
          caption={`Bags in ${delivery.code}`}
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
        />
      </div>

      {/* Hidden on screen; window.print() renders one label per bag. */}
      <div className="hidden print:block">
        {delivery.batches.map((bag) => (
          <div key={bag.id} className="print-label">
            <div className="font-mono text-body">{bag.code}</div>
            <div className="font-mono text-caption">{bag.component.sku}</div>
            <div className="text-body">
              {bag.component.name}
              {bag.component.value ? ` ${bag.component.value}` : ""}
            </div>
            <div className="text-caption">
              Qty {bag.qtyReceived.toLocaleString()} {bag.component.unit} ·{" "}
              {bag.manufacturer.name}
            </div>
            {bag.lotRef ? <div className="text-caption">Lot {bag.lotRef}</div> : null}
            <div className="text-caption">
              {formatDate(bag.arrivalDate)} · {delivery.code}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
