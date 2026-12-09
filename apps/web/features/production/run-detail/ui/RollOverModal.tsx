"use client";

import { useState } from "react";
import { ArrowDownToLine } from "lucide-react";

import { BatchCodeTag, useComponentBatches } from "@/entities/component-batch";
import { useRollOver, type ProductionRunDetail, type SourceView } from "@/entities/production";
import { PICKER_LIMIT } from "@/shared/api/picker-limit";
import { formatDate } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { ErrorStateAlert } from "@/shared/ui/error-alert";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { toast } from "@/shared/ui/toast";
import { Muted, P } from "@/shared/ui/typography";

/**
 * Carrying a spent bag's tail into the next one instead of stranding it.
 *
 * The remainder is too small to build a unit on its own, so it is combined
 * with a top-up from the replacement into a bag holding exactly one unit's
 * worth. That bag feeds exactly one unit, which is what keeps a recall precise:
 * the tail's pieces end up in ONE identifiable unit rather than being smeared
 * across a whole sub-batch.
 */
export function RollOverModal({
  run,
  source,
  isOpen,
  onClose,
}: {
  run: ProductionRunDetail;
  source: SourceView;
  isOpen: boolean;
  onClose: () => void;
}) {
  if (!isOpen) return null;
  return <RollOverForm run={run} source={source} onClose={onClose} />;
}

function RollOverForm({
  run,
  source,
  onClose,
}: {
  run: ProductionRunDetail;
  source: SourceView;
  onClose: () => void;
}) {
  const { rollOver, isRollingOver } = useRollOver();
  const [replacementBatchId, setReplacementBatchId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const bags = useComponentBatches({
    componentId: source.componentId,
    hasStock: "true",
    // A roll-over bag belongs to the run that built it, so it can never be the
    // replacement for another one.
    kind: "STANDARD",
    sort: "arrivalDate",
    dir: "asc",
    limit: PICKER_LIMIT,
  });

  const tail = source.qtyRemaining;
  const topUp = source.qtyPerUnit - tail;
  const options = bags.batches.filter((bag) => bag.id !== source.componentBatchId);
  const picked = options.find((bag) => bag.id === replacementBatchId);
  const enoughToTopUp = picked ? picked.qtyRemaining >= topUp : true;

  const onConfirm = async () => {
    setError(null);
    try {
      await rollOver({
        id: run.id,
        componentId: source.componentId,
        replacementBatchId,
      });
      toast.success(
        `Rolled ${tail} over — one unit will carry pieces from both bags`,
      );
      onClose();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not roll the batch over",
      );
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Roll over ${source.batchCode}`}
      subtitle={`${tail} left — not enough for the ${source.qtyPerUnit} one unit needs`}
      className="sm:max-w-[640px]"
      cancelText="Leave them on the shelf"
      confirmText={isRollingOver ? "Rolling over…" : "Create the roll-over bag"}
      isConfirmDisabled={isRollingOver || !replacementBatchId || !enoughToTopUp}
      onConfirm={() => void onConfirm()}
    >
      <div className="flex flex-col gap-4">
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

        <div className="flex flex-wrap items-center gap-2 text-body-sm">
          <span className="font-mono text-caption text-text-2">{source.sku}</span>
          <span className="text-text-1">
            {source.name}
            {source.value ? ` ${source.value}` : ""}
          </span>
          <BatchCodeTag code={source.batchCode} />
          <span className="text-caption text-coral-text">{tail} left</span>
        </div>

        <InputGroup
          label="Top up from"
          type="select"
          required
          placeholder={
            bags.isLoading
              ? "Loading…"
              : options.length === 0
                ? "No other bags of this component with stock"
                : "Pick the next bag"
          }
          options={options.map((bag) => ({
            value: bag.id,
            label: `${bag.code} · ${bag.manufacturer?.name ?? "unknown maker"} · ${bag.qtyRemaining.toLocaleString()} left`,
          }))}
          value={replacementBatchId}
          onValueChange={setReplacementBatchId}
          helpText="The run continues from this bag once the roll-over unit is closed out."
        />

        {picked && !enoughToTopUp ? (
          <Alert variant="warning">
            <AlertTitle>
              {picked.code} holds {picked.qtyRemaining.toLocaleString()}, and {topUp} is
              needed to complete a unit
            </AlertTitle>
          </Alert>
        ) : null}

        {picked && enoughToTopUp ? (
          <Alert>
            <ArrowDownToLine />
            <AlertTitle>
              Count {topUp} from {picked.code} into a bag with the {tail} from{" "}
              {source.batchCode}
            </AlertTitle>
            <AlertDescription>
              <Muted>
                That makes {source.qtyPerUnit} — exactly one unit. The new bag gets its
                own printed code, and the one unit built from it records pieces from
                both bags.
                {picked.lotRef ? ` Lot ${picked.lotRef}.` : ""}
                {picked.arrivalDate ? ` Arrived ${formatDate(picked.arrivalDate)}.` : ""}
              </Muted>
            </AlertDescription>
          </Alert>
        ) : null}

        <P className="text-caption text-text-3">
          Declining leaves the {tail} on the shelf for a future run — nothing is written
          off either way.
        </P>
      </div>
    </Modal>
  );
}
