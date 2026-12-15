"use client";

import { formatPlacement } from "@/shared/lib/placement";
import { formatDate } from "@/shared/lib/utils";
import { H3 } from "@/shared/ui/typography";

import { BatchCodeTag } from "./BatchCodeTag";
import type { ComponentBatch } from "../model/component-batch.schema";

/**
 * The printable label for ONE BAG: the code, what is in it, and where it came
 * from.
 *
 * It lives in the entity layer rather than inside the intake feature because
 * two places print it — the modal shown straight after saving, and the stock
 * table, where someone reprints a label that fell off or smudged. Only the
 * surrounding modal differs, so only the modal is duplicated.
 *
 * It is per BAG, not per batch: every bag of a batch carries the same code, so
 * the quantity and the "2 of 3" are the only things telling two of them apart
 * on the shelf. `qtyReceived` is the batch total and would be wrong on a label
 * for one bag of several.
 *
 * `print-label` and the print rules live in globals.css, so window.print()
 * yields the labels alone on paper while the page stays readable on screen.
 */
export function BagLabelCard({
  batch,
  qty,
  number,
}: {
  batch: ComponentBatch;
  /** What this bag holds — a receipt fact, never drawn down. */
  qty: number;
  /** 1-based, the "2" in "bag 2 of 3". */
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

/** Every bag of a batch, in label order. */
export function bagLabelsOf(batch: ComponentBatch) {
  return batch.bags.map((qty, index) => ({ batch, qty, number: index + 1 }));
}
