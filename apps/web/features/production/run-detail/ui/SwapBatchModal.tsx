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

/**
 * Swapping a fresh bag in for one that ran dry.
 *
 * Only offered for components whose bag is empty: swapping a bag that still has
 * stock would silently orphan the remainder, and the run's provenance is only
 * unambiguous because one bag feeds one component at a time.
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
    limit: 500,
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
      title="Swap an empty batch"
      subtitle="Pick a replacement batch for each component that ran out."
      className="sm:max-w-[640px]"
      cancelText="Cancel"
      confirmText={isSwapping ? "Swapping…" : "Swap batches"}
      isConfirmDisabled={isSwapping || !allPicked}
      onConfirm={() => void onConfirm()}
    >
      <div className="flex flex-col gap-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {needSwap.length === 0 ? (
          <Muted>No batches have run out — nothing to swap.</Muted>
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
                  <span className="text-caption text-coral-text">empty</span>
                </div>

                <InputGroup
                  label="Replacement batch"
                  type="select"
                  required
                  placeholder={
                    bags.isLoading
                      ? "Loading…"
                      : options.length === 0
                        ? "No other batches with stock"
                        : "Pick a batch"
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
