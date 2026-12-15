"use client";

import { useQueryState } from "nuqs";
import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpLeft,
  PackageSearch,
  Search,
  TriangleAlert,
} from "lucide-react";

import { BatchCodeTag } from "@/entities/component-batch";
import {
  classifyCode,
  useComponentBatchTrace,
  useSubBatchTrace,
} from "@/entities/trace";
import { formatDate, formatDateTime } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { InputGroup } from "@/shared/ui/input-group";
import { Loader } from "@/shared/ui/loader";
import { PageHeader } from "@/shared/ui/page-header";
import { H3, Muted, P } from "@/shared/ui/typography";

/**
 * Trace & Recall — the two directions of the same chain.
 *
 * The user has a physical label in hand — a bag code or a unit ID — and should
 * not have to know which endpoint that implies. The prefix decides, and the
 * searched code lives in the URL so a trace can be shared as a link.
 */
export default function Trace() {
  const [committed, setCommitted] = useQueryState("code", { defaultValue: "" });
  const [draft, setDraft] = useState(committed);

  const code = committed.trim().toUpperCase();
  const kind = code ? classifyCode(code) : "UNKNOWN";

  const subBatch = useSubBatchTrace(kind === "SUB_BATCH" ? code : null);
  const bag = useComponentBatchTrace(kind === "COMPONENT_BATCH" ? code : null);

  const isLoading = subBatch.isLoading || bag.isLoading;
  const notFound = subBatch.isError || bag.isError;

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Trace & Recall"
        description="Enter a batch code (CB-…) to find every unit containing it, or a unit ID (PB-…-A) to inspect every component batch inside it."
      />

      <Card className="gap-4 p-5">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void setCommitted(
              draft.trim() === "" ? null : draft.trim().toUpperCase(),
            );
          }}
        >
          <InputGroup
            label="Label or unit code"
            placeholder="CB-2026-0001 or PB-2026-0001-A"
            iconLeft={<Search className="size-4" />}
            value={draft}
            onValueChange={setDraft}
            className="min-w-[240px] flex-1 sm:max-w-md"
            inputClassName="font-mono uppercase"
          />
          <Button type="submit">Trace</Button>
          {code ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setDraft("");
                void setCommitted(null);
              }}
            >
              Clear
            </Button>
          ) : null}
        </form>

        <div className="flex flex-wrap items-center gap-4 border-t border-card-line pt-3 text-caption text-text-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="font-mono text-text-2">CB-YYYY-NNNN</span>
            <span>Forward recall from component batch</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="font-mono text-text-2">PB-YYYY-NNNN-X</span>
            <span>Backward provenance from unit block</span>
          </span>
        </div>
      </Card>

      {code && kind === "UNKNOWN" ? (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>That does not look like a traceable code</AlertTitle>
          <AlertDescription>
            <P>
              Batch codes look like{" "}
              <span className="font-mono">CB-2026-0001</span>. Unit IDs look
              like <span className="font-mono">PB-2026-0001-A</span>.
            </P>
          </AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader className="size-7" />
        </div>
      ) : null}

      {notFound ? (
        <Alert variant="destructive">
          <AlertTitle>Nothing found for {code}</AlertTitle>
          <AlertDescription>
            <P>{subBatch.error ?? bag.error}</P>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* ---------- a unit ID: backward and forward ---------- */}
      {subBatch.trace ? (
        <div className="flex flex-col gap-6">
          <Card className="gap-4 border-l-4 border-l-info p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <H3 className="font-mono text-h3 text-text-1">
                    {subBatch.trace.subBatch.code}
                  </H3>
                  <Badge variant="info">
                    {subBatch.trace.subBatch.runStatus}
                  </Badge>
                </div>
                <p className="text-body-sm text-text-2">
                  <span className="font-mono text-caption text-text-3">
                    {subBatch.trace.subBatch.product.sku}
                  </span>{" "}
                  — {subBatch.trace.subBatch.product.name}
                </p>
              </div>
              <Badge variant="secondary" className="font-mono">
                Run {subBatch.trace.subBatch.runCode}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-lg border border-card-line bg-card-fill p-3.5 sm:grid-cols-3">
              <div>
                <span className="block text-[12px] text-text-3">
                  Good units
                </span>
                <span className="numeric text-h3 font-semibold text-success">
                  {subBatch.trace.subBatch.goodQty.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="block text-[12px] text-text-3">Scrapped</span>
                <span className="numeric text-h3 font-semibold text-text-2">
                  {subBatch.trace.subBatch.scrapQty.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="block text-[12px] text-text-3">Closed by</span>
                <span className="block text-body-sm font-medium text-text-1">
                  {subBatch.trace.subBatch.closedBy.name}
                </span>
                <span className="block text-[12px] text-text-3">
                  {formatDateTime(subBatch.trace.subBatch.closedAt)}
                </span>
              </div>
            </div>
          </Card>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <H3>
                Component provenance ({subBatch.trace.consumption.length})
              </H3>
              <Muted>Exact batches drawn for this unit block</Muted>
            </div>
            <div className="relative flex flex-col gap-3 pl-6 before:absolute before:top-4 before:bottom-4 before:left-2 before:w-px before:bg-card-line-strong">
              {subBatch.trace.consumption.map((entry) => (
                <div key={entry.componentBatchId} className="relative">
                  <span
                    aria-hidden
                    className="absolute top-5 -left-6 size-2.5 translate-x-[3px] rounded-full bg-accent ring-4 ring-base"
                  />
                  <Card className="gap-2 p-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <BatchCodeTag code={entry.batchCode} />
                      <span className="font-mono text-caption text-text-2">
                        {entry.component.sku}
                      </span>
                      <span className="font-medium text-text-1">
                        {entry.component.name}
                        {entry.component.value
                          ? ` ${entry.component.value}`
                          : ""}
                      </span>
                      <span className="numeric ml-auto rounded-md bg-card-fill px-2.5 py-0.5 text-caption font-medium text-text-1">
                        {entry.qtyConsumed.toLocaleString()} used
                      </span>
                    </div>
                    {entry.rollOverParts.length > 0 ? (
                      <div className="flex flex-col gap-1 rounded-md border border-card-line bg-card-fill p-2.5">
                        <Muted className="text-caption">
                          A roll-over bag, carried across a bag change. Its pieces came
                          from:
                        </Muted>
                        {entry.rollOverParts.map((part) => (
                          <div
                            key={part.componentBatchId}
                            className="flex flex-wrap items-center gap-2 text-caption"
                          >
                            <BatchCodeTag code={part.batchCode} />
                            <span className="numeric text-text-1">
                              {part.qty.toLocaleString()}
                            </span>
                            <Muted>
                              {part.manufacturer ?? "unknown maker"}
                              {part.lotRef ? ` · lot ${part.lotRef}` : ""}
                            </Muted>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <Muted className="text-caption text-text-2">
                      {entry.manufacturer
                        ? `Manufacturer: ${entry.manufacturer.name}`
                        : "Manufacturer unknown"}
                      {entry.lotRef ? ` | Lot ${entry.lotRef}` : ""}
                      {entry.supplier
                        ? ` | Supplier: ${entry.supplier.name}`
                        : ""}
                      {` | Arrived ${formatDate(entry.arrivalDate)}`}
                    </Muted>
                  </Card>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* ---------- a bag code: the recall query ---------- */}
      {bag.trace ? (
        <div className="flex flex-col gap-6">
          <Card className="gap-4 border-l-4 border-l-accent p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <BatchCodeTag
                    code={bag.trace.bag.batchCode}
                    className="text-body"
                  />
                  <span className="font-mono text-caption text-text-2">
                    {bag.trace.bag.component.sku}
                  </span>
                </div>
                <H3>
                  {bag.trace.bag.component.name}
                  {bag.trace.bag.component.value
                    ? ` ${bag.trace.bag.component.value}`
                    : ""}
                </H3>
                <Muted className="text-caption text-text-2">
                  {bag.trace.bag.manufacturer
                    ? `Manufacturer: ${bag.trace.bag.manufacturer.name}`
                    : "Manufacturer unknown"}
                  {bag.trace.bag.lotRef ? ` | Lot ${bag.trace.bag.lotRef}` : ""}
                  {bag.trace.bag.supplier
                    ? ` | Supplier: ${bag.trace.bag.supplier.name}`
                    : ""}
                  {` | Arrived ${formatDate(bag.trace.bag.arrivalDate)}`}
                </Muted>
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-card-line rounded-lg border border-card-line bg-card-fill">
              <div className="p-3.5">
                <span className="block text-[12px] text-text-3">Received</span>
                <span className="numeric text-h3 font-semibold text-text-1">
                  {bag.trace.bag.qtyReceived.toLocaleString()}
                </span>
              </div>
              <div className="p-3.5">
                <span className="block text-[12px] text-text-3">Consumed</span>
                <span className="numeric text-h3 font-semibold text-text-2">
                  {bag.trace.bag.qtyConsumed.toLocaleString()}
                </span>
              </div>
              <div className="p-3.5">
                <span className="block text-[12px] text-text-3">Remaining</span>
                <span className="numeric text-h3 font-semibold text-success">
                  {bag.trace.bag.qtyRemaining.toLocaleString()}
                </span>
              </div>
            </div>
          </Card>

          <Alert
            variant={bag.trace.subBatches.length > 0 ? "warning" : "default"}
          >
            {bag.trace.subBatches.length > 0 ? <TriangleAlert /> : null}
            <AlertTitle>
              {bag.trace.subBatches.length} affected unit block(s) —{" "}
              {bag.trace.affectedUnits.toLocaleString()} units built from this
              batch
            </AlertTitle>
            <AlertDescription>
              <P>
                {bag.trace.subBatches.length === 0
                  ? "Nothing has been built from this batch yet."
                  : "Every unit in these blocks carries a part from this batch."}
              </P>
            </AlertDescription>
          </Alert>

          <div className="flex flex-col gap-3">
            <H3>Downstream unit blocks</H3>
            {bag.trace.subBatches.length === 0 ? (
              <Card className="items-center py-8 text-center">
                <Muted className="inline-flex items-center gap-1.5">
                  <PackageSearch className="size-4" aria-hidden />
                  This batch has not been used in production yet.
                </Muted>
              </Card>
            ) : (
              <div className="relative flex flex-col gap-3 pl-6 before:absolute before:top-4 before:bottom-4 before:left-2 before:w-px before:bg-card-line-strong">
                {bag.trace.subBatches.map((block) => (
                  <div key={block.subBatchId} className="relative">
                    <span
                      aria-hidden
                      className="absolute top-5 -left-6 size-2.5 translate-x-[3px] rounded-full bg-amber ring-4 ring-base"
                    />
                    <Card className="gap-1.5 p-4">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-body font-semibold text-text-1">
                          {block.subBatchCode}
                        </span>
                        <span className="font-mono text-caption text-text-2">
                          {block.product.sku}
                        </span>
                        <div className="ml-auto flex flex-wrap items-center gap-2">
                          <span className="numeric rounded-md bg-card-fill px-2.5 py-0.5 text-caption text-text-2">
                            {block.qtyConsumed.toLocaleString()} parts used
                          </span>
                          <span className="numeric rounded-md bg-success-tint px-2.5 py-0.5 text-caption font-medium text-success">
                            {block.goodQty.toLocaleString()} units made
                          </span>
                        </div>
                      </div>
                      <Muted className="text-caption text-text-3">
                        Run {block.runCode} | Closed{" "}
                        {formatDate(block.closedAt)}
                      </Muted>
                    </Card>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {!code ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="gap-2.5 p-5">
            <div className="flex items-center gap-2 text-accent">
              <ArrowDownRight className="size-4" aria-hidden />
              <span className="text-body-sm font-semibold text-text-1">
                Forward recall (Batch to units)
              </span>
            </div>
            <P>
              Start with a component batch code like{" "}
              <span className="font-mono text-caption text-text-1">
                CB-2026-0001
              </span>{" "}
              to list every sub-batch and finished unit built from a suspect
              reel or lot.
            </P>
          </Card>

          <Card className="gap-2.5 p-5">
            <div className="flex items-center gap-2 text-info">
              <ArrowUpLeft className="size-4" aria-hidden />
              <span className="text-body-sm font-semibold text-text-1">
                Backward provenance (Unit to batches)
              </span>
            </div>
            <P>
              Start with a unit block ID like{" "}
              <span className="font-mono text-caption text-text-1">
                PB-2026-0001-A
              </span>{" "}
              to inspect every supplier, manufacturer, lot number, and batch
              drawn into that build.
            </P>
          </Card>
        </div>
      ) : null}
    </section>
  );
}
