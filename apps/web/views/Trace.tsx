"use client";

import { useQueryState } from "nuqs";
import { useState } from "react";
import { PackageSearch, Search, TriangleAlert } from "lucide-react";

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
import { H1, H3, Muted, P } from "@/shared/ui/typography";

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
      <div>
        <H1 className="text-h3 md:text-h2">Trace &amp; Recall</H1>
        <Muted>
          Enter a bag code (CB-…) to find every unit containing it, or a unit ID
          (PB-…-A) to see exactly what went into it.
        </Muted>
      </div>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void setCommitted(draft.trim() === "" ? null : draft.trim().toUpperCase());
        }}
      >
        <InputGroup
          label="Code"
          placeholder="CB-2026-0001 or PB-2026-0001-A"
          iconLeft={<Search className="size-4" />}
          value={draft}
          onValueChange={setDraft}
          className="max-w-sm"
          inputClassName="font-mono"
        />
        <Button type="submit">Trace</Button>
      </form>

      {code && kind === "UNKNOWN" ? (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>That does not look like a traceable code</AlertTitle>
          <AlertDescription>
            <P>
              Bag codes look like <span className="font-mono">CB-2026-0001</span>.
              Unit IDs look like <span className="font-mono">PB-2026-0001-A</span>.
            </P>
          </AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="flex justify-center py-10">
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
        <div className="flex flex-col gap-4">
          <Card className="gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <H3 className="font-mono text-body">{subBatch.trace.subBatch.code}</H3>
              <Badge variant="info">{subBatch.trace.subBatch.runStatus}</Badge>
              <Muted className="ml-auto">
                Run {subBatch.trace.subBatch.runCode}
              </Muted>
            </div>
            <P>
              {subBatch.trace.subBatch.product.sku} —{" "}
              {subBatch.trace.subBatch.product.name}
            </P>
            <div className="flex flex-wrap gap-4 text-body-sm">
              <span className="numeric">
                {subBatch.trace.subBatch.goodQty} good
              </span>
              <span className="numeric text-text-2">
                {subBatch.trace.subBatch.scrapQty} scrapped
              </span>
            </div>
            <Muted>
              Closed by {subBatch.trace.subBatch.closedBy.name} ·{" "}
              {formatDateTime(subBatch.trace.subBatch.closedAt)}
            </Muted>
          </Card>

          <div className="flex flex-col gap-2">
            <H3>What went into it</H3>
            {subBatch.trace.consumption.map((entry) => (
              <Card key={entry.componentBatchId} className="gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <BatchCodeTag code={entry.batchCode} />
                  <span className="font-mono text-caption text-text-2">
                    {entry.component.sku}
                  </span>
                  <span className="text-text-1">
                    {entry.component.name}
                    {entry.component.value ? ` ${entry.component.value}` : ""}
                  </span>
                  <span className="numeric ml-auto text-text-1">
                    {entry.qtyConsumed.toLocaleString()} used
                  </span>
                </div>
                <Muted>
                  {entry.manufacturer ? `Made by ${entry.manufacturer.name}` : "Maker unknown"}
                  {entry.lotRef ? ` · lot ${entry.lotRef}` : ""}
                  {entry.supplier ? ` · bought from ${entry.supplier.name}` : ""}
                  · arrived {formatDate(entry.arrivalDate)}
                </Muted>
              </Card>
            ))}
          </div>

        </div>
      ) : null}

      {/* ---------- a bag code: the recall query ---------- */}
      {bag.trace ? (
        <div className="flex flex-col gap-4">
          <Card className="gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <BatchCodeTag code={bag.trace.bag.batchCode} className="text-body" />
              <span className="font-mono text-caption text-text-2">
                {bag.trace.bag.component.sku}
              </span>
              <span className="text-text-1">
                {bag.trace.bag.component.name}
                {bag.trace.bag.component.value ? ` ${bag.trace.bag.component.value}` : ""}
              </span>
            </div>
            <Muted>
              {bag.trace.bag.manufacturer
                ? `Made by ${bag.trace.bag.manufacturer.name}`
                : "Maker unknown"}
              {bag.trace.bag.lotRef ? ` · lot ${bag.trace.bag.lotRef}` : ""}
              {bag.trace.bag.supplier ? ` · bought from ${bag.trace.bag.supplier.name}` : ""}
              {" "}· arrived {formatDate(bag.trace.bag.arrivalDate)}
            </Muted>
            <div className="flex flex-wrap gap-4 text-body-sm">
              <span className="numeric">{bag.trace.bag.qtyReceived.toLocaleString()} received</span>
              <span className="numeric text-text-2">
                {bag.trace.bag.qtyConsumed.toLocaleString()} used
              </span>
              <span className="numeric text-text-1">
                {bag.trace.bag.qtyRemaining.toLocaleString()} left
              </span>
            </div>
          </Card>

          <Alert variant={bag.trace.subBatches.length > 0 ? "warning" : "default"}>
            {bag.trace.subBatches.length > 0 ? <TriangleAlert /> : null}
            <AlertTitle>
              {bag.trace.subBatches.length} affected unit block(s) ·{" "}
              {bag.trace.affectedUnits.toLocaleString()} units built from this bag
            </AlertTitle>
            <AlertDescription>
              <P>
                {bag.trace.subBatches.length === 0
                  ? "Nothing has been built from this bag yet."
                  : "Every unit in these blocks carries a part from this bag."}
              </P>
            </AlertDescription>
          </Alert>

          <div className="flex flex-col gap-2">
            <H3>Unit blocks containing this bag</H3>
            {bag.trace.subBatches.length === 0 ? (
              <Card>
                <Muted>
                  <PackageSearch className="mr-1 inline size-4" />
                  This bag has not been used in production yet.
                </Muted>
              </Card>
            ) : (
              bag.trace.subBatches.map((block) => (
                <Card key={block.subBatchId} className="gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-body text-text-1">
                      {block.subBatchCode}
                    </span>
                    <span className="font-mono text-caption text-text-2">
                      {block.product.sku}
                    </span>
                    <span className="numeric ml-auto text-text-2">
                      {block.qtyConsumed.toLocaleString()} parts used
                    </span>
                    <span className="numeric text-text-1">{block.goodQty} units made</span>
                  </div>
                  <Muted>
                    Run {block.runCode} · closed {formatDate(block.closedAt)}
                  </Muted>
                </Card>
              ))
            )}
          </div>
        </div>
      ) : null}

      {!code ? (
        <Card>
          <Muted>
            Traceability is read from recorded rows, not inferred — a run names
            the exact bags it drew from, so a recall answers in one query.
          </Muted>
        </Card>
      ) : null}
    </section>
  );
}
