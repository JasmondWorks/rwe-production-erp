"use client";

import { Printer } from "lucide-react";

import {
  BatchCodeTag,
  type ComponentBatch,
  type ReceivedShipment,
} from "@/entities/component-batch";
import { formatPlacement } from "@/shared/lib/placement";
import { formatDate } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import Modal from "@/shared/ui/modal";
import { H3, Muted } from "@/shared/ui/typography";

/**
 * The labels to print — one per bag, every bag of a batch carrying its code.
 *
 * Shown immediately after saving, because that is the moment someone is
 * standing over the carton. Dismissing it loses nothing — the codes stay on
 * the stock list and are searchable there.
 *
 * `print-label` and the print rules live in globals.css, so window.print()
 * yields the labels alone on paper while the modal stays readable on screen.
 */
export function ShipmentLabels({
  shipment,
  onDismiss,
}: {
  shipment: ReceivedShipment;
  onDismiss: () => void;
}) {
  const labels = shipment.batches.flatMap((batch) =>
    batch.bags.map((qty, index) => ({ batch, qty, number: index + 1 })),
  );

  return (
    <Modal
      isOpen
      onClose={onDismiss}
      title={`Shipment ${shipment.code} added to inventory`}
      subtitle={`${labels.length} label${labels.length === 1 ? "" : "s"}, one for each bag`}
      className="sm:max-w-[520px]"
      confirmText="Done"
      onConfirm={onDismiss}
    >
      <div className="flex flex-col gap-4">
        <Alert variant="success" className="print:hidden">
          <AlertTitle>Print these now</AlertTitle>
          <AlertDescription>
            <Muted>
              Each code identifies its batch from here on — production selects
              batches by it, and a recall traces back through it.
            </Muted>
          </AlertDescription>
        </Alert>

        <div className="flex justify-end print:hidden">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer />
            Print labels
          </Button>
        </div>

        {labels.map(({ batch, qty, number }) => (
          <BagLabel key={`${batch.id}-${number}`} batch={batch} qty={qty} number={number} />
        ))}
      </div>
    </Modal>
  );
}

function BagLabel({
  batch,
  qty,
  number,
}: {
  batch: ComponentBatch;
  qty: number;
  number: number;
}) {
  const facts: [label: string, value: string | null | undefined][] = [
    ["Qty", `${qty.toLocaleString()} ${batch.component.unit}`],
    ["Bag", `${number} of ${batch.bags.length}`],
    ["Made by", batch.manufacturer?.name],
    ["Bought from", batch.supplier?.name],
    ["Lot", batch.lotRef],
    ["Store", formatPlacement(batch)],
    ["Arrived", formatDate(batch.arrivalDate)],
  ];

  return (
    <div className="print-label flex flex-col gap-1 rounded-md border border-card-line-strong bg-card-raised p-4">
      <BatchCodeTag code={batch.code} className="print-code self-start text-h3" />
      <span className="font-mono text-caption text-text-2">{batch.component.sku}</span>
      <H3 className="text-body">
        {batch.component.name}
        {batch.component.value ? ` ${batch.component.value}` : ""}
      </H3>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-caption text-text-2">
        {facts.map(([label, value]) =>
          value ? (
            <div key={label} className="contents">
              <dt>{label}</dt>
              <dd className="numeric text-text-1">{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
    </div>
  );
}
