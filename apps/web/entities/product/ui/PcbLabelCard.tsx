"use client";

import { cn } from "@/shared/lib/utils";
import { H3 } from "@/shared/ui/typography";

import type { ProductDetail } from "../model/product.schema";

/**
 * The printable label for a finished board, SKU and name plus whatever the
 * product's own `pcbLabelText` adds — silkscreen text, revision, anything
 * the assembler needs on the physical board.
 *
 * Mirrors `BagLabelCard`: a pure, data-driven card in the entity layer so any
 * screen that needs to print one can, without owning the print rules itself
 * (`print-label` in globals.css).
 */
export function PcbLabelCard({ product }: { product: ProductDetail }) {
  return (
    <div className="print-label flex flex-col gap-1 rounded-md border border-card-line-strong bg-card-raised p-4">
      <span
        className={cn(
          "print-code inline-flex w-fit shrink-0 items-center rounded-md",
          "bg-card-fill px-2.5 py-0.5 font-mono text-caption font-medium tracking-tight",
          "text-text-1",
        )}
      >
        {product.sku}
      </span>
      <H3 className="text-body">{product.name}</H3>
      {product.pcbLabelText ? (
        <p className="whitespace-pre-wrap text-caption text-text-2">{product.pcbLabelText}</p>
      ) : null}
    </div>
  );
}
