"use client";

import { Printer } from "lucide-react";

import { BatchCodeTag } from "@/entities/component-batch";
import type { DeliveryDetail } from "@/entities/delivery";
import { formatDate } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import Modal from "@/shared/ui/modal";
import { H3, Muted } from "@/shared/ui/typography";

/**
 * The labels to print and attach to each bag.
 *
 * Shown once, right after saving, because that is the moment someone is
 * standing over the cartons. The codes stay retrievable from the delivery
 * detail page, so dismissing this is not destructive.
 *
 * `print-label` and the print rules live in globals.css, so window.print()
 * gives one label per bag on paper while the modal stays readable on screen.
 */
export function PrintableLabels({
  delivery,
  onDismiss,
}: {
  delivery: DeliveryDetail;
  onDismiss: () => void;
}) {
  return (
    <Modal
      isOpen
      onClose={onDismiss}
      title={`${delivery.code} recorded`}
      subtitle={`${delivery.batchCount} bag(s) — attach one label to each`}
      className="sm:max-w-[760px]"
      cancelText="Done"
      onCancel={onDismiss}
    >
      <div className="flex flex-col gap-4">
        <Alert variant="success" className="print:hidden">
          <AlertTitle>Print these now</AlertTitle>
          <AlertDescription>
            <Muted>
              Each code identifies one physical bag for the rest of its life —
              production selects bags by this code, and a recall traces back
              through it.
            </Muted>
          </AlertDescription>
        </Alert>

        <div className="flex justify-end print:hidden">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer />
            Print labels
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 print:grid-cols-2">
          {delivery.batches.map((bag) => (
            <div
              key={bag.id}
              className="print-label flex flex-col gap-1 rounded-md border border-card-line-strong bg-card-raised p-3"
            >
              <BatchCodeTag code={bag.code} className="self-start text-body" />
              <span className="font-mono text-caption text-text-2">
                {bag.component.sku}
              </span>
              <H3 className="text-body">
                {bag.component.name}
                {bag.component.value ? ` ${bag.component.value}` : ""}
              </H3>
              <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-caption text-text-2">
                <dt>Qty</dt>
                <dd className="numeric text-text-1">
                  {bag.qtyReceived.toLocaleString()} {bag.component.unit}
                </dd>
                <dt>Made by</dt>
                <dd className="text-text-1">{bag.manufacturer.name}</dd>
                {bag.lotRef ? (
                  <>
                    <dt>Lot</dt>
                    <dd className="font-mono text-text-1">{bag.lotRef}</dd>
                  </>
                ) : null}
                <dt>Arrived</dt>
                <dd>{formatDate(bag.arrivalDate)}</dd>
                <dt>Delivery</dt>
                <dd className="font-mono">{delivery.code}</dd>
              </dl>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
