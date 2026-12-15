"use client";

import { Printer } from "lucide-react";

import {
  BagLabelCard,
  bagLabelsOf,
  type ReceivedShipment,
} from "@/entities/component-batch";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import Modal from "@/shared/ui/modal";
import { Muted } from "@/shared/ui/typography";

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
  const labels = shipment.batches.flatMap(bagLabelsOf);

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
          <BagLabelCard key={`${batch.id}-${number}`} batch={batch} qty={qty} number={number} />
        ))}
      </div>
    </Modal>
  );
}
