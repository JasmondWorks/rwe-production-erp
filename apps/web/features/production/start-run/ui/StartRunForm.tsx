"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TriangleAlert } from "lucide-react";

import { BatchCodeTag, useComponentBatches } from "@/entities/component-batch";
import { useProduct, useProducts } from "@/entities/product";
import { useStartProduction } from "@/entities/production";
import { ROUTES } from "@/shared/config/routes";
import { formatDate } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { InputGroup } from "@/shared/ui/input-group";
import { Loader } from "@/shared/ui/loader";
import { toast } from "@/shared/ui/toast";
import { H3, Muted, P } from "@/shared/ui/typography";
import { PICKER_LIMIT } from "@/shared/api/picker-limit";
import { ErrorStateAlert } from "@/shared/ui/error-alert";

/**
 * Starting a run: pick the product, then pick ONE bag per component.
 *
 * The number that matters is "units these bags can make", bounded by whichever
 * bag runs out first — shown live as the operator chooses, because it is what
 * tells them whether a swap is coming before they even start.
 */
export function StartRunForm() {
  const router = useRouter();
  const { startProduction, isStarting } = useStartProduction();

  const [productId, setProductId] = useState("");
  const [plannedQty, setPlannedQty] = useState("100");
  const [note, setNote] = useState("");
  /**
   * Picks are stored WITH the product they belong to, so changing product
   * yields an empty selection by derivation rather than by resetting state in
   * an effect.
   */
  const [picksFor, setPicksFor] = useState<{
    productId: string;
    picks: Record<string, string>;
  }>({ productId: "", picks: {} });
  const [formError, setFormError] = useState<string | null>(null);

  const products = useProducts({ isActive: "true", limit: PICKER_LIMIT });
  const { product, isLoading: isLoadingProduct } = useProduct(productId || undefined);

  // Every bag with stock, fetched once and grouped client-side rather than one
  // request per BOM line.
  const bags = useComponentBatches(
    { hasStock: "true", sort: "arrivalDate", dir: "asc", limit: PICKER_LIMIT },
    Boolean(productId),
  );

  // Stale picks from a previously selected product are simply not read.
  const picks = picksFor.productId === productId ? picksFor.picks : {};
  const setPick = (componentId: string, componentBatchId: string) =>
    setPicksFor((current) => ({
      productId,
      picks: {
        ...(current.productId === productId ? current.picks : {}),
        [componentId]: componentBatchId,
      },
    }));

  const bom = product?.bom ?? [];
  const bagsFor = (componentId: string) =>
    bags.batches.filter((bag) => bag.component.id === componentId);

  const chosen = bom
    .map((line) => {
      const bag = bags.batches.find((b) => b.id === picks[line.componentId]);
      return bag ? { line, bag } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const allPicked = bom.length > 0 && chosen.length === bom.length;

  // The binding constraint: whichever chosen bag empties first.
  const maxUnits = allPicked
    ? Math.min(
        ...chosen.map(({ line, bag }) =>
          Math.floor(bag.qtyRemaining / line.qtyPerUnit),
        ),
      )
    : null;

  const onSubmit = async () => {
    setFormError(null);
    const planned = Number.parseInt(plannedQty, 10);

    if (!productId) return setFormError("Pick a product first.");
    if (!Number.isFinite(planned) || planned < 1) {
      return setFormError("Planned quantity must be at least 1.");
    }
    if (!allPicked) {
      const missing = bom
        .filter((line) => !picks[line.componentId])
        .map((line) => line.sku);
      return setFormError(`Pick a batch for: ${missing.join(", ")}`);
    }

    try {
      const run = await startProduction({
        productId,
        plannedQty: planned,
        note: note || undefined,
        sources: bom.map((line) => ({
          componentId: line.componentId,
          componentBatchId: picks[line.componentId]!,
        })),
      });
      toast.success(`${run.code} started`);
      router.push(`${ROUTES.PRODUCTION}/${run.id}`);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Could not start the run",
      );
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {/*
        A failed list used to render as an empty dropdown with no explanation,
        which is how a 400 from an over-sized `limit` stayed invisible. Say so
        instead.
      */}
      {products.isError ? (
        <ErrorStateAlert
          title="Could not load the product list"
          message={products.error}
          onRetry={() => void products.refetch()}
        />
      ) : null}
      {bags.isError ? (
        <ErrorStateAlert
          title="Could not load component batches"
          message={bags.error}
          onRetry={() => void bags.refetch()}
        />
      ) : null}

      <Card>
        <H3>What to build</H3>
        <div className="grid gap-4 sm:grid-cols-2">
          <InputGroup
            label="Product"
            type="select"
            required
            placeholder={products.isLoading ? "Loading…" : "Pick a product"}
            options={products.products.map((p) => ({
              value: p.id,
              label: `${p.sku} — ${p.name}`,
            }))}
            value={productId}
            onValueChange={setProductId}
          />
          <InputGroup
            label="Planned quantity"
            type="number"
            min={1}
            required
            helpText="What you intend to build. Actual output is the sum of the sub-batches."
            value={plannedQty}
            onValueChange={setPlannedQty}
          />
          <InputGroup
            label="Note"
            type="textarea"
            className="sm:col-span-2"
            value={note}
            onValueChange={setNote}
          />
        </div>
      </Card>

      {!productId ? (
        <Card>
          <Muted>Pick a product to choose its component batches.</Muted>
        </Card>
      ) : isLoadingProduct || bags.isLoading ? (
        <div className="flex justify-center py-10">
          <Loader className="size-7" />
        </div>
      ) : bom.length === 0 ? (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>This product has no BOM</AlertTitle>
          <AlertDescription>
            Add components to its bill of materials before starting a run.
          </AlertDescription>
        </Alert>
      ) : (
        <Card>
          <div className="flex flex-col gap-1">
            <H3>Choose a batch per component</H3>
            <Muted>
              The run draws from exactly these batches. Nothing is auto-allocated,
              which is what makes a unit traceable to the batch it came from.
            </Muted>
          </div>

          <div className="flex flex-col gap-4">
            {bom.map((line) => {
              const options = bagsFor(line.componentId);
              const picked = options.find((bag) => bag.id === picks[line.componentId]);
              const unitsFromPick = picked
                ? Math.floor(picked.qtyRemaining / line.qtyPerUnit)
                : null;

              return (
                <div
                  key={line.componentId}
                  className="grid gap-3 rounded-md border border-card-line p-3 sm:grid-cols-[1fr_1fr]"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-caption text-text-2">{line.sku}</span>
                    <P className="text-text-1">
                      {line.name}
                      {line.value ? ` ${line.value}` : ""}
                    </P>
                    <Muted>
                      {line.qtyPerUnit} {line.unit} per unit · {line.onHand.toLocaleString()}{" "}
                      in stock across all batches
                    </Muted>
                  </div>

                  <div className="flex flex-col gap-1">
                    <InputGroup
                      label="Batch"
                      type="select"
                      required
                      placeholder={
                        options.length === 0 ? "No batches with stock" : "Pick a batch"
                      }
                      options={options.map((bag) => ({
                        value: bag.id,
                        label: `${bag.code} · ${bag.manufacturer?.name ?? "unknown maker"} · ${bag.qtyRemaining.toLocaleString()} left`,
                      }))}
                      value={picks[line.componentId] ?? ""}
                      onValueChange={(next) => setPick(line.componentId, next)}
                    />
                    {picked ? (
                      <Muted>
                        Arrived {formatDate(picked.arrivalDate)}
                        {picked.lotRef ? ` · lot ${picked.lotRef}` : ""} → covers{" "}
                        <span className="numeric text-text-1">{unitsFromPick}</span> units
                      </Muted>
                    ) : options.length === 0 ? (
                      <Muted className="text-coral-text">
                        Receive a shipment of this component first.
                      </Muted>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {allPicked ? (
        <Card>
          <H3>These batches can make</H3>
          <div className="flex items-baseline gap-2">
            <span className="numeric text-h3 text-accent">{maxUnits}</span>
            <Muted>units before a batch runs out</Muted>
          </div>
          <div className="flex flex-col gap-1">
            {chosen.map(({ line, bag }) => {
              const units = Math.floor(bag.qtyRemaining / line.qtyPerUnit);
              const isBinding = units === maxUnits;
              return (
                <div key={line.componentId} className="flex items-center gap-2 text-body-sm">
                  <BatchCodeTag code={bag.code} />
                  <span className="text-text-2">{line.sku}</span>
                  <span className="numeric text-text-1">{units} units</span>
                  {isBinding ? (
                    <span className="text-caption text-amber">← runs out first</span>
                  ) : null}
                </div>
              );
            })}
          </div>
          {maxUnits !== null && maxUnits < Number.parseInt(plannedQty, 10) ? (
            <Alert variant="warning">
              <TriangleAlert />
              <AlertDescription>
                You planned {plannedQty} but these batches cover {maxUnits}. The run
                can still start — you will swap a batch partway through, which
                closes out a sub-batch first.
              </AlertDescription>
            </Alert>
          ) : null}
        </Card>
      ) : null}

      <div>
        <Button onClick={() => void onSubmit()} isLoading={isStarting} disabled={!allPicked}>
          {isStarting ? "Starting…" : "Start production run"}
        </Button>
      </div>
    </div>
  );
}
