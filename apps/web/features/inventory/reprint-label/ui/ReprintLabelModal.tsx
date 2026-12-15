"use client";

import { Printer } from "lucide-react";

import {
  BagLabelCard,
  bagLabelsOf,
  type ComponentBatch,
} from "@/entities/component-batch";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import Modal from "@/shared/ui/modal";
import { Muted } from "@/shared/ui/typography";

/**
 * Reprinting the labels for one batch that is already on the shelf.
 *
 * The intake modal prints these once, at the moment of receipt. A label then
 * falls off a bag, or smudges, and whoever is at the shelf needs another —
 * which is a different moment, reached from the stock table rather than from
 * the end of a wizard. Same label, different doorway, so only the modal here
 * is new: the card itself is `BagLabelCard` in the entity layer.
 *
 * It needs no request. Every field a label shows is already on the table row
 * that opened it, so reprinting costs nothing and works on a slow connection.
 */
export function ReprintLabelModal({
  batch,
  onClose,
}: {
  batch: ComponentBatch;
  onClose: () => void;
}) {
  const labels = bagLabelsOf(batch);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Labels for ${batch.code}`}
      subtitle={`${labels.length} bag${labels.length === 1 ? "" : "s"} in this batch`}
      className="sm:max-w-[520px]"
      confirmText="Done"
      onConfirm={onClose}
    >
      <div className="flex flex-col gap-4">
        <Alert className="print:hidden">
          <AlertDescription>
            <Muted>
              Reprinting changes nothing on the shelf — the code, the quantities
              and the bag numbers are the ones recorded at intake. If what is in
              a bag no longer matches its label, adjust the batch instead.
            </Muted>
          </AlertDescription>
        </Alert>

        <div className="flex justify-end print:hidden">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer />
            Print labels
          </Button>
        </div>

        {labels.map(({ qty, number }) => (
          <BagLabelCard key={number} batch={batch} qty={qty} number={number} />
        ))}
      </div>
    </Modal>
  );
}
