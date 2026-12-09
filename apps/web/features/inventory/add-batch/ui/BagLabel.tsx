"use client";

import { Printer } from "lucide-react";

import { BatchCodeTag, type ComponentBatch } from "@/entities/component-batch";
import { formatDate } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import Modal from "@/shared/ui/modal";
import { H3, Muted } from "@/shared/ui/typography";

/**
 * The label to print and tape to the bag.
 *
 * Shown immediately after saving, because that is the moment someone is
 * standing over the carton. Dismissing it loses nothing — the code stays on
 * the stock list and is searchable there.
 *
 * `print-label` and the print rules live in globals.css, so window.print()
 * yields the label alone on paper while the modal stays readable on screen.
 */
export function BagLabel({
  bag,
  onDismiss,
  onAddAnother,
}: {
  bag: ComponentBatch;
  onDismiss: () => void;
  onAddAnother: () => void;
}) {
  return (
    <Modal
      isOpen
      onClose={onDismiss}
      title={`${bag.code} added to inventory`}
      subtitle="Attach this label to the bag"
      className="sm:max-w-[520px]"
      cancelText="Done"
      onCancel={onDismiss}
      confirmText="Add another bag"
      onConfirm={onAddAnother}
    >
      <div className="flex flex-col gap-4">
        <Alert variant="success" className="print:hidden">
          <AlertTitle>Print this now</AlertTitle>
          <AlertDescription>
            <Muted>
              This code identifies the bag for the rest of its life — production
              selects bags by it, and a recall traces back through it.
            </Muted>
          </AlertDescription>
        </Alert>

        <div className="flex justify-end print:hidden">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer />
            Print label
          </Button>
        </div>

        <div className="print-label flex flex-col gap-1 rounded-md border border-card-line-strong bg-card-raised p-4">
          <BatchCodeTag code={bag.code} className="print-code self-start text-h3" />
          <span className="font-mono text-caption text-text-2">{bag.component.sku}</span>
          <H3 className="text-body">
            {bag.component.name}
            {bag.component.value ? ` ${bag.component.value}` : ""}
          </H3>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-caption text-text-2">
            <dt>Qty</dt>
            <dd className="numeric text-text-1">
              {bag.qtyReceived.toLocaleString()} {bag.component.unit}
            </dd>
            {bag.manufacturer ? (
              <>
                <dt>Made by</dt>
                <dd className="text-text-1">{bag.manufacturer.name}</dd>
              </>
            ) : null}
            {bag.supplier ? (
              <>
                <dt>Bought from</dt>
                <dd>{bag.supplier.name}</dd>
              </>
            ) : null}
            {bag.lotRef ? (
              <>
                <dt>Lot</dt>
                <dd className="font-mono text-text-1">{bag.lotRef}</dd>
              </>
            ) : null}
            <dt>Arrived</dt>
            <dd>{formatDate(bag.arrivalDate)}</dd>
          </dl>
        </div>
      </div>
    </Modal>
  );
}
