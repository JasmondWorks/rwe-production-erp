"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";

import { BatchCodeTag } from "@/entities/component-batch";
import { useCloseSubBatch, type ProductionRunDetail } from "@/entities/production";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { toast } from "@/shared/ui/toast";
import { H3, Muted, P } from "@/shared/ui/typography";

/**
 * Closing out a sub-batch — the moment a unique ID is minted for every unit in
 * it.
 *
 * Components for good + scrap are consumed, because a scrapped board used its
 * parts too; only good units get the ID and enter finished stock. The preview
 * shows exactly what will be drawn from which bag, so the operator confirms
 * against the physical bags in front of them.
 */
export function CloseSubBatchModal({
  run,
  isOpen,
  onClose,
}: {
  run: ProductionRunDetail;
  isOpen: boolean;
  onClose: () => void;
}) {
  // Mounted only while open, so every open starts from the useState defaults.
  // That is cheaper and less fragile than resetting six fields in an effect.
  if (!isOpen) return null;
  return <CloseSubBatchForm run={run} onClose={onClose} />;
}

function CloseSubBatchForm({
  run,
  onClose,
}: {
  run: ProductionRunDetail;
  onClose: () => void;
}) {
  const { closeSubBatch, isClosing } = useCloseSubBatch();

  const [goodQty, setGoodQty] = useState("");
  const [scrapQty, setScrapQty] = useState("0");
  const [note, setNote] = useState("");
  const [endRun, setEndRun] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shortfalls, setShortfalls] = useState<string[]>([]);

  const good = Number.parseInt(goodQty, 10) || 0;
  const scrap = Number.parseInt(scrapQty, 10) || 0;
  const units = good + scrap;
  const maxUnits = run.maxUnitsNow ?? 0;
  const overLimit = units > maxUnits;

  const onConfirm = async () => {
    setError(null);
    setShortfalls([]);

    if (units < 1) {
      setError("Record at least one unit, good or scrap.");
      return;
    }

    try {
      const updated = await closeSubBatch({
        id: run.id,
        goodQty: good,
        scrapQty: scrap,
        note: note || undefined,
        endRun,
      });
      const latest = updated.subBatches.at(-1);
      toast.success(
        latest
          ? `${latest.code} closed — ${latest.goodQty} unit(s) carry this ID`
          : "Sub-batch closed",
      );
      onClose();
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : "Could not close the sub-batch";
      setError(message);
      // The API returns a per-component shortage list; surface it rather than
      // leaving the operator to guess which bag fell short.
      const detail = (caught as { details?: { message: string }[] }).details;
      if (Array.isArray(detail)) setShortfalls(detail.map((d) => d.message));
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Log finished units"
      subtitle={`One ID will be minted for every unit in this block — ${run.code}-${String.fromCharCode(65 + run.subBatchCount)}`}
      className="sm:max-w-[640px]"
      cancelText="Cancel"
      confirmText={isClosing ? "Closing…" : "Close sub-batch"}
      isConfirmDisabled={isClosing || units < 1}
      onConfirm={() => void onConfirm()}
    >
      <div className="flex flex-col gap-4">
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>{error}</AlertTitle>
            {shortfalls.length > 0 ? (
              <AlertDescription>
                <ul className="list-inside list-disc">
                  {shortfalls.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </AlertDescription>
            ) : null}
          </Alert>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <InputGroup
            label="Good units"
            type="number"
            min={0}
            required
            helpText="These get the sub-batch ID and enter finished stock."
            value={goodQty}
            onValueChange={setGoodQty}
          />
          <InputGroup
            label="Scrapped units"
            type="number"
            min={0}
            helpText="Their components are still consumed."
            value={scrapQty}
            onValueChange={setScrapQty}
          />
        </div>

        <Alert variant={overLimit ? "warning" : "default"}>
          {overLimit ? <TriangleAlert /> : null}
          <AlertTitle>
            {units} unit(s) of components will be consumed
            {overLimit ? ` — these batches cover only ${maxUnits}` : ""}
          </AlertTitle>
          <AlertDescription>
            <Muted>
              {overLimit
                ? "Lower the count, or swap a batch first."
                : `${maxUnits} unit(s) possible with the current batches.`}
            </Muted>
          </AlertDescription>
        </Alert>

        {units > 0 && !overLimit ? (
          <div className="flex flex-col gap-2">
            <H3 className="text-body">Will draw from</H3>
            {run.activeSources.map((source) => {
              const draw = source.qtyPerUnit * units;
              const after = source.qtyRemaining - draw;
              return (
                <div
                  key={source.componentId}
                  className="flex flex-wrap items-center gap-2 text-body-sm"
                >
                  <BatchCodeTag code={source.batchCode} />
                  <span className="font-mono text-caption text-text-2">{source.sku}</span>
                  <span className="numeric text-text-1">{draw.toLocaleString()}</span>
                  <Muted>
                    leaving {after.toLocaleString()}
                    {after === 0 ? " — batch empties, a swap will be needed" : ""}
                  </Muted>
                </div>
              );
            })}
          </div>
        ) : null}

        <InputGroup
          label="Note"
          type="textarea"
          value={note}
          onValueChange={setNote}
        />

        <InputGroup
          label="End the run after this"
          type="checkbox"
          helpText="Leave unticked to keep producing, swapping batches as they empty."
          value={endRun}
          onCheckedChange={(next) => setEndRun(next === true)}
        />

        <P className="text-caption text-text-3">
          Closed sub-batches cannot be edited — their IDs are printed on physical
          units. Corrections are adjustments.
        </P>
      </div>
    </Modal>
  );
}
