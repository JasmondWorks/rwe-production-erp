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
 * parts too; only good units get the ID and enter finished stock. Damage is
 * recorded here too, but per component rather than per board: a crushed reel of
 * capacitors is capacitors gone, not boards. The preview shows exactly what
 * will be drawn from which bag, so the operator confirms against the physical
 * bags in front of them.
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
  const [damaged, setDamaged] = useState<Record<string, string>>({});
  const [showDamage, setShowDamage] = useState(false);
  const [note, setNote] = useState("");
  const [endRun, setEndRun] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shortfalls, setShortfalls] = useState<string[]>([]);

  const good = Number.parseInt(goodQty, 10) || 0;
  const scrap = Number.parseInt(scrapQty, 10) || 0;
  const units = good + scrap;

  const damageFor = (componentId: string) =>
    Number.parseInt(damaged[componentId] ?? "", 10) || 0;

  const damagedComponents = run.activeSources
    .map((source) => ({ componentId: source.componentId, qty: damageFor(source.componentId) }))
    .filter((entry) => entry.qty > 0);

  const damagedTotal = damagedComponents.reduce((sum, entry) => sum + entry.qty, 0);

  /**
   * Per-bag arithmetic, done here rather than from `maxUnitsNow`: damage is not
   * spread evenly across components, so one bag can fall short while the rest
   * have room, and the operator needs to see which one.
   */
  const rows = run.activeSources.map((source) => {
    const forUnits = source.qtyPerUnit * units;
    const damage = damageFor(source.componentId);
    const draw = forUnits + damage;
    return {
      source,
      forUnits,
      damage,
      draw,
      after: source.qtyRemaining - draw,
      short: Math.max(0, draw - source.qtyRemaining),
    };
  });

  const shortRows = rows.filter((row) => row.short > 0);
  const overLimit = shortRows.length > 0;
  const hasSomethingToRecord = units > 0 || damagedComponents.length > 0;

  const onConfirm = async () => {
    setError(null);
    setShortfalls([]);

    if (!hasSomethingToRecord) {
      setError("Record at least one unit or one damaged component.");
      return;
    }

    try {
      const updated = await closeSubBatch({
        id: run.id,
        goodQty: good,
        scrapQty: scrap,
        damagedComponents,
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
      isConfirmDisabled={isClosing || !hasSomethingToRecord}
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
            helpText="Whole boards written off. Their components are still consumed."
            value={scrapQty}
            onValueChange={setScrapQty}
          />
        </div>

        <div className="flex flex-col gap-3 rounded-md border border-card-line bg-card-fill p-4">
          <div className="flex flex-col gap-1">
            <H3 className="text-body">Damaged components</H3>
            <Muted className="text-caption">
              Parts lost at the bench — dropped, crushed, mis-soldered. Named one by
              one with the quantity gone, drawn from the same bag as the build but
              never counted as material that went into a unit.
            </Muted>
          </div>

          {showDamage ? (
            <div className="flex flex-col gap-3">
              {run.activeSources.map((source) => (
                <InputGroup
                  key={source.componentId}
                  label={
                    source.value
                      ? `${source.value} — ${source.name}`
                      : source.name
                  }
                  type="number"
                  min={0}
                  helpText={`${source.sku} · bag ${source.batchCode} · ${source.qtyRemaining.toLocaleString()} left`}
                  value={damaged[source.componentId] ?? ""}
                  onValueChange={(next) =>
                    setDamaged((previous) => ({ ...previous, [source.componentId]: next }))
                  }
                />
              ))}
            </div>
          ) : (
            <button
              type="button"
              className="self-start text-body-sm text-accent underline-offset-4 hover:underline"
              onClick={() => setShowDamage(true)}
            >
              Record damaged components
            </button>
          )}

          {damagedTotal > 0 ? (
            <Muted className="text-caption">
              {damagedTotal.toLocaleString()} part(s) across{" "}
              {damagedComponents.length} component(s) will be written off as damaged.
            </Muted>
          ) : null}
        </div>

        <Alert variant={overLimit ? "warning" : "default"}>
          {overLimit ? <TriangleAlert /> : null}
          <AlertTitle>
            {overLimit
              ? `${shortRows.length} batch(es) cannot cover this close-out`
              : `${units} unit(s) of components${damagedTotal > 0 ? ` plus ${damagedTotal.toLocaleString()} damaged part(s)` : ""} will be drawn`}
          </AlertTitle>
          <AlertDescription>
            <Muted>
              {overLimit
                ? "Lower a count, or swap a batch first."
                : `${run.maxUnitsNow ?? 0} unit(s) possible with the current batches, before damage.`}
            </Muted>
          </AlertDescription>
        </Alert>

        {hasSomethingToRecord ? (
          <div className="flex flex-col gap-2">
            <H3 className="text-body">Will draw from</H3>
            {rows
              .filter((row) => row.draw > 0)
              .map((row) => (
                <div
                  key={row.source.componentId}
                  className="flex flex-wrap items-center gap-2 text-body-sm"
                >
                  <BatchCodeTag code={row.source.batchCode} />
                  <span className="font-mono text-caption text-text-2">
                    {row.source.sku}
                  </span>
                  <span className="numeric text-text-1">{row.draw.toLocaleString()}</span>
                  {row.damage > 0 ? (
                    <Muted>
                      ({row.forUnits.toLocaleString()} built + {row.damage.toLocaleString()}{" "}
                      damaged)
                    </Muted>
                  ) : null}
                  <Muted>
                    {row.short > 0
                      ? `short ${row.short.toLocaleString()} — swap this batch`
                      : `leaving ${row.after.toLocaleString()}${
                          row.after === 0 ? " — batch empties, a swap will be needed" : ""
                        }`}
                  </Muted>
                </div>
              ))}
          </div>
        ) : null}

        <InputGroup label="Note" type="textarea" value={note} onValueChange={setNote} />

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
