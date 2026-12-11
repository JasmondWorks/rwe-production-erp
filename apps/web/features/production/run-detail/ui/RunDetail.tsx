"use client";

import { useState } from "react";
import { ArrowRightLeft, CheckCircle2, PackageCheck, TriangleAlert } from "lucide-react";

import { BatchCodeTag } from "@/entities/component-batch";
import {
  RunStatusBadge,
  useEndProductionRun,
  useProductionRun,
} from "@/entities/production";
import { formatDateTime } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ErrorStateAlert } from "@/shared/ui/error-alert";
import { Loader } from "@/shared/ui/loader";
import { ConfirmationModal } from "@/shared/ui/Modal/Modals/ConfirmationModal";
import { toast } from "@/shared/ui/toast";
import { H1, H3, Muted, P } from "@/shared/ui/typography";

import { CloseSubBatchModal } from "./CloseSubBatchModal";
import { SwapBatchModal } from "./SwapBatchModal";

/**
 * The run screen.
 *
 * Three things have to be obvious at a glance: which bags are feeding the run
 * right now, how many more units they can make, and which bag has run dry and
 * is blocking progress.
 */
export function RunDetail({ runId, canAct }: { runId: string; canAct: boolean }) {
  const { run, isLoading, isError, error, refetch } = useProductionRun(runId);
  const { endRun, isEnding } = useEndProductionRun();

  const [isClosing, setIsClosing] = useState(false);
  const [isSwapping, setIsSwapping] = useState(false);
  const [isEndConfirmOpen, setIsEndConfirmOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="size-7" />
      </div>
    );
  }

  if (isError || !run) {
    return (
      <ErrorStateAlert
        title="Could not load this run"
        message={error}
        onRetry={() => void refetch()}
      />
    );
  }

  const isActive = run.status === "IN_PROGRESS";
  const needsSwap = run.exhaustedSources.length > 0;
  const canProduce = isActive && !needsSwap && (run.maxUnitsNow ?? 0) > 0;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <H1 className="font-mono text-h3 tracking-tight md:text-h2">{run.code}</H1>
            <RunStatusBadge status={run.status} />
          </div>
          <Muted>
            {run.product.sku} — {run.product.name} · planned {run.plannedQty.toLocaleString()}
          </Muted>
        </div>

        {canAct && isActive ? (
          <div className="flex flex-wrap gap-2">
            {needsSwap ? (
              <Button size="sm" onClick={() => setIsSwapping(true)}>
                <ArrowRightLeft />
                Swap empty batch
              </Button>
            ) : null}
            <Button
              size="sm"
              variant={needsSwap ? "outline" : "default"}
              onClick={() => setIsClosing(true)}
            >
              <PackageCheck />
              Log finished units
            </Button>
            <Button size="sm" variant="outline" onClick={() => setIsEndConfirmOpen(true)}>
              End run
            </Button>
          </div>
        ) : null}
      </div>

      {needsSwap && isActive ? (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>
            {run.exhaustedSources.length} batch(es) have run out — the run is paused
          </AlertTitle>
          <AlertDescription>
            <P>
              Log the units produced so far, then swap in a fresh batch. Closing out
              first is what keeps each sub-batch tied to exactly the batches that fed
              it.
            </P>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="gap-1">
          <Muted>Good so far</Muted>
          <span className="numeric text-h3 text-accent">
            {run.goodQtyTotal.toLocaleString()}
          </span>
        </Card>
        <Card className="gap-1">
          <Muted>Scrapped</Muted>
          <span className="numeric text-h3 text-text-1">
            {run.scrapQtyTotal.toLocaleString()}
          </span>
        </Card>
        <Card className="gap-1">
          <Muted>These batches can still make</Muted>
          <span className="numeric text-h3 text-text-1">
            {run.maxUnitsNow ?? 0}
          </span>
        </Card>
      </div>

      <Card>
        <div className="flex flex-col gap-1">
          <H3>Feeding this run</H3>
          <Muted>
            The run draws from exactly these batches. Nothing is auto-allocated.
          </Muted>
        </div>
        <div className="flex flex-col gap-2">
          {run.activeSources.map((source) => {
            const isBinding =
              run.maxUnitsNow !== null && source.unitsAvailable === run.maxUnitsNow;
            return (
              <div
                key={source.componentId}
                className="flex flex-wrap items-center gap-2 rounded-md border border-card-line px-3 py-2 text-body-sm"
              >
                <BatchCodeTag code={source.batchCode} />
                <span className="font-mono text-caption text-text-2">{source.sku}</span>
                <span className="text-text-1">
                  {source.name}
                  {source.value ? ` ${source.value}` : ""}
                </span>
                <Muted className="ml-auto">
                  {source.manufacturer}
                  {source.lotRef ? ` · lot ${source.lotRef}` : ""}
                </Muted>
                <span className="numeric text-text-1">
                  {source.qtyRemaining.toLocaleString()} left
                </span>
                <span className="numeric text-caption text-text-2">
                  → {source.unitsAvailable} units
                </span>
                {source.qtyRemaining === 0 ? (
                  <span className="text-caption text-coral-text">empty</span>
                ) : isBinding ? (
                  <span className="text-caption text-amber">runs out first</span>
                ) : null}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="flex flex-col gap-2">
        <H3>Logged sub-batches</H3>
        <Muted>
          Each code is the identity printed on every unit in that block, tied to
          the exact batches in force when it closed.
        </Muted>

        {run.subBatches.length === 0 ? (
          <Card>
            <Muted>
              Nothing logged yet.
              {canProduce ? " Use “Log finished units” when a block is done." : ""}
            </Muted>
          </Card>
        ) : (
          run.subBatches.map((subBatch) => (
            <Card key={subBatch.id} className="gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 className="size-4 text-accent" aria-hidden />
                <span className="font-mono text-body text-text-1">{subBatch.code}</span>
                <span className="numeric text-body-sm text-text-1">
                  {subBatch.goodQty.toLocaleString()} good
                </span>
                {subBatch.scrapQty > 0 ? (
                  <span className="numeric text-caption text-text-2">
                    {subBatch.scrapQty.toLocaleString()} scrapped
                  </span>
                ) : null}
                <Muted className="ml-auto">
                  {subBatch.closedBy.name} · {formatDateTime(subBatch.closedAt)}
                </Muted>
              </div>

              <div className="flex flex-col gap-1 border-t border-card-line pt-2">
                {subBatch.consumption.map((entry) => (
                  <div
                    key={entry.componentId}
                    className="flex flex-wrap items-center gap-2 text-caption"
                  >
                    <BatchCodeTag code={entry.batchCode} />
                    <span className="font-mono text-text-2">{entry.sku}</span>
                    <span className="numeric text-text-1">
                      {entry.qtyConsumed.toLocaleString()}
                    </span>
                    <Muted>{entry.manufacturer}</Muted>
                  </div>
                ))}
              </div>

              {subBatch.note ? <P className="text-caption">{subBatch.note}</P> : null}
            </Card>
          ))
        )}
      </div>

      {canAct ? (
        <>
          <CloseSubBatchModal
            run={run}
            isOpen={isClosing}
            onClose={() => setIsClosing(false)}
          />
          <SwapBatchModal
            run={run}
            isOpen={isSwapping}
            onClose={() => setIsSwapping(false)}
          />
          <ConfirmationModal
            isOpen={isEndConfirmOpen}
            onClose={() => setIsEndConfirmOpen(false)}
            title={`End ${run.code}?`}
            description="No further units can be logged against this run. Sub-batches already closed keep their IDs and their finished stock."
            confirmText="End run"
            isPending={isEnding}
            onConfirm={async () => {
              try {
                await endRun(run.id);
                toast.success(`${run.code} ended`);
                setIsEndConfirmOpen(false);
              } catch (caught) {
                toast.error(
                  caught instanceof Error ? caught.message : "Could not end the run",
                );
              }
            }}
          />
        </>
      ) : null}
    </section>
  );
}
