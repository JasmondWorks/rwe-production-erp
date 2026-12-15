"use client";

import { formatDate } from "@/shared/lib/utils";
import { H3 } from "@/shared/ui/typography";

import { BatchCodeTag } from "./BatchCodeTag";
import type { ComponentBatch } from "../model/component-batch.schema";

/**
 * The printable label for one bag: the code, what is in it, and where it came
 * from.
 *
 * It lives in the entity layer rather than inside the intake feature because
 * two places print it — the modal shown straight after saving, and the stock
 * table, where someone reprints a label that fell off or smudged. Only the
 * surrounding modal differs, so only the modal is duplicated.
 *
 * `print-label` and the print rules live in globals.css, so window.print()
 * yields the label alone on paper while the page stays readable on screen.
 */
export function BagLabelCard({ bag }: { bag: ComponentBatch }) {
  return (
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
  );
}
