"use client";

import { useState } from "react";

import { BatchCodeTag, useComponentBatches } from "@/entities/component-batch";
import { useSwapSources, type ProductionRunDetail } from "@/entities/production";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { toast } from "@/shared/ui/toast";
import { Muted } from "@/shared/ui/typography";
import { formatDate } from "@/shared/lib/utils";
import { PICKER_LIMIT } from "@/shared/api/picker-limit";
import { ErrorStateAlert } from "@/shared/ui/error-alert";

/**
 * Swapping a fresh bag in for one that is spent.
 *
 * Spent is not the same as empty: a bag holding 2 of a part the BOM takes 6 of
 * can build nothing, so it is offered here too, and its remainder stays on the
 * shelf for a product that draws fewer per unit.
 *
 * Only spent bags are offered. Swapping one that can still build would orphan
 * the remainder mid-run, and the run's provenance is unambiguous precisely
 * because one bag feeds one component at a time.
 */
export function SwapBatchModal({
  run,
  isOpen,
  onClose,
}: {
  run: ProductionRunDetail;
  isOpen: boolean;
  onClose: () => void;
}) {
  // Fresh mount per open — see the note in CloseSubBatchModal.
  if (!isOpen) return null;
  return <SwapBatchForm run={run} onClose={onClose} />;
}

function SwapBatchForm({
  run,
  onClose,
}: {
  run: ProductionRunDetail;
  onClose: () => void;
}) {
  const { swapSources, isSwapping } = useSwapSources();
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const bags = useComponentBatches({
    hasStock: "true",
    sort: "arrivalDate",
    dir: "asc",
    limit: PICKER_LIMIT,
  });

  const needSwap = run.exhaustedSources;
  const allPicked =
    needSwap.length > 0 && needSwap.every((source) => picks[source.componentId]);

  const onConfirm = async () => {
    setError(null);
    try {
      await swapSources({
        id: run.id,
        sources: needSwap.map((source) => ({
          componentId: source.componentId,
          componentBatchId: picks[source.componentId]!,
        })),
      });
      toast.success("Batch swapped — the run can continue");
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not swap the batch");
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Swap a spent batch"
      subtitle="Pick a replacement bag for each component that can no longer build a unit."
      className="sm:max-w-[640px]"
      cancelText="Cancel"
      confirmText={isSwapping ? "Swapping…" : "Swap batches"}
      isConfirmDisabled={isSwapping || !allPicked}
      onConfirm={() => void onConfirm()}
    >
      <div className="flex flex-col gap-4">
        {/* An empty replacement picker is indistinguishable from "no stock
            anywhere" unless the failure is stated. */}
        {bags.isError ? (
          <ErrorStateAlert
            title="Could not load replacement batches"
            message={bags.error}
            onRetry={() => void bags.refetch()}
          />
        ) : null}
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {needSwap.length === 0 ? (
          <Muted>Every bag can still build — nothing to swap.</Muted>
        ) : (
          needSwap.map((source) => {
            const options = bags.batches.filter(
              (bag) => bag.component.id === source.componentId,
            );
            const picked = options.find((bag) => bag.id === picks[source.componentId]);

            return (
              <div
                key={source.componentId}
                className="flex flex-col gap-2 rounded-md border border-card-line p-3"
              >
                <div className="flex flex-wrap items-center gap-2 text-body-sm">
                  <span className="font-mono text-caption text-text-2">{source.sku}</span>
                  <span className="text-text-1">{source.name}</span>
                  <BatchCodeTag code={source.batchCode} />
                  <span className="text-caption text-coral-text">
                    {source.qtyRemaining === 0
                      ? "empty"
                      : `${source.qtyRemaining.toLocaleString()} left — under the ${source.qtyPerUnit} needed per unit`}
                  </span>
                </div>

                <InputGroup
                  label="Replacement batch"
                  type="select"
                  required
                  placeholder={
                    bags.isLoading
                      ? "Loading…"
                      : options.length === 0
                        ? "No other bags with stock"
                        : "Pick a bag"
                  }
                  options={options.map((bag) => ({
                    value: bag.id,
                    label: `${bag.code} · ${bag.manufacturer?.name ?? "unknown maker"} · ${bag.qtyRemaining.toLocaleString()} left`,
                  }))}
                  value={picks[source.componentId] ?? ""}
                  onValueChange={(next) =>
                    setPicks((current) => ({ ...current, [source.componentId]: next }))
                  }
                />

                {picked ? (
                  <Muted>
                    Arrived {formatDate(picked.arrivalDate)}
                    {picked.lotRef ? ` · lot ${picked.lotRef}` : ""} → covers{" "}
                    {Math.floor(picked.qtyRemaining / source.qtyPerUnit)} more units
                  </Muted>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
}
