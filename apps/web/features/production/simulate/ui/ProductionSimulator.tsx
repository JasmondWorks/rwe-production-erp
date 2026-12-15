"use client";

import { useState } from "react";
import {
  CheckCircle2,
  FlaskConical,
  Plus,
  TriangleAlert,
  X,
} from "lucide-react";

import { useProducts } from "@/entities/product";
import { useSimulateProduction } from "@/entities/production";
import { PICKER_LIMIT } from "@/shared/api/picker-limit";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ErrorStateAlert } from "@/shared/ui/error-alert";
import { InputGroup } from "@/shared/ui/input-group";
import { Table, type TableColumn } from "@/shared/ui/Table";
import { H3, Muted, P } from "@/shared/ui/typography";

interface PlanRow {
  key: number;
  productId: string;
  qty: string;
}

let nextKey = 1;
const emptyRow = (): PlanRow => ({ key: nextKey++, productId: "", qty: "" });

/**
 * A what-if before committing to a run: several products, desired quantities,
 * and whether the shelf can cover the lot.
 *
 * It exists because per-product figures mislead when products share
 * components. "This board alone: 77" and "that board alone: 18" are both true
 * and together impossible, since the same ESP32 feeds both. Only the combined
 * demand answers the question actually being asked.
 */
export function ProductionSimulator() {
  const products = useProducts({ isActive: "true", limit: PICKER_LIMIT });
  const { runSimulation, simulation, isSimulating, error, reset } =
    useSimulateProduction();

  const [rows, setRows] = useState<PlanRow[]>([emptyRow()]);

  const plan = rows
    .map((row) => ({
      productId: row.productId,
      qty: Number.parseInt(row.qty, 10) || 0,
    }))
    .filter((item) => item.productId !== "" && item.qty > 0);

  const duplicated =
    new Set(plan.map((item) => item.productId)).size !== plan.length;

  const setRow = (key: number, patch: Partial<PlanRow>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );

  const onRun = async () => {
    reset();
    try {
      await runSimulation({ items: plan });
    } catch {
      // Surfaced through `error` below; nothing is written, so nothing to undo.
    }
  };

  const componentColumns: readonly TableColumn<
    NonNullable<typeof simulation>["demand"][number]
  >[] = [
    {
      key: "sku",
      header: "Component",
      primary: true,
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-mono text-caption text-text-2">{row.sku}</span>
          <span>
            {row.name}
            {row.value ? ` ${row.value}` : ""}
          </span>
        </span>
      ),
    },
    {
      key: "required",
      header: "Needed",
      numeric: true,
      cell: (row) => row.required.toLocaleString(),
    },
    {
      key: "onHand",
      header: "On hand",
      numeric: true,
      cell: (row) => row.onHand.toLocaleString(),
    },
    {
      key: "shortfall",
      header: "Short",
      numeric: true,
      cell: (row) =>
        row.shortfall > 0 ? (
          <span className="text-coral-text">
            {row.shortfall.toLocaleString()}
          </span>
        ) : (
          <span className="text-text-3">—</span>
        ),
    },
    {
      key: "leftover",
      header: "Left after",
      numeric: true,
      cell: (row) =>
        row.shortfall > 0 ? (
          <span className="text-text-3">—</span>
        ) : (
          <span className="flex flex-col items-end">
            <span>{row.leftover.toLocaleString()}</span>
            {row.strandedLeftover > 0 ? (
              <span className="text-caption text-amber">
                too few for another unit
              </span>
            ) : null}
          </span>
        ),
    },
    {
      key: "bagsNeeded",
      header: "Bags",
      numeric: true,
      // More than one bag means a bag change, and therefore a sub-batch
      // close-out mid-run — worth knowing before starting, not during.
      cell: (row) => (
        <span className="flex flex-col items-end">
          <span>{row.bagsNeeded.toLocaleString()}</span>
          {row.bagsNeeded > 1 ? (
            <span className="text-caption text-text-3">
              {row.bagsNeeded - 1} change(s)
            </span>
          ) : null}
        </span>
      ),
    },
  ];

  return (
    <Card className="gap-4">
      <div className="flex flex-col gap-1">
        <H3 className="flex items-center gap-2">
          <FlaskConical className="size-4 text-accent" aria-hidden />
          Plan check
        </H3>
        <Muted className="max-w-prose">
          Try several products together before starting anything. Products share
          components, so what each could build on its own is not what they can
          build at the same time.
        </Muted>
      </div>

      {products.isError ? (
        <ErrorStateAlert
          title="Could not load the product list"
          message={products.error}
          onRetry={() => void products.refetch()}
        />
      ) : null}

      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <div key={row.key} className="flex flex-wrap items-end gap-3">
            <div>
              <InputGroup
                label="Product"
                type="select"
                placeholder={products.isLoading ? "Loading…" : "Pick a product"}
                options={products.products.map((product) => ({
                  value: product.id,
                  label: `${product.sku} — ${product.name}`,
                }))}
                value={row.productId}
                onValueChange={(next) => setRow(row.key, { productId: next })}
                // Takes the room left over rather than a fixed width, so a long
                // "SKU — name" has somewhere to go before it has to be clipped.
                className="w-full sm:min-w-64 sm:flex-1"
              />
            </div>
            <div>
              <InputGroup
                label="Quantity"
                type="number"
                min={1}
                placeholder="e.g. 50"
                value={row.qty}
                onValueChange={(next) => setRow(row.key, { qty: next })}
                className="w-full sm:w-32 sm:shrink-0"
              />
            </div>
            {rows.length > 1 ? (
              <Button
                variant="ghost"
                size="sm"
                className="h-10"
                aria-label="Remove this line"
                onClick={() =>
                  setRows((current) =>
                    current.filter((item) => item.key !== row.key),
                  )
                }
              >
                <X />
              </Button>
            ) : null}
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRows((current) => [...current, emptyRow()])}
          >
            <Plus />
            Add a product
          </Button>
          <Button
            size="sm"
            disabled={plan.length === 0 || duplicated || isSimulating}
            onClick={() => void onRun()}
          >
            {isSimulating ? "Checking…" : "Check the plan"}
          </Button>
        </div>

        {duplicated ? (
          <Muted className="text-caption text-coral-text">
            List each product once, with the total quantity wanted.
          </Muted>
        ) : null}
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {simulation ? (
        <div className="flex flex-col gap-4 border-t border-card-line pt-4">
          <Alert variant={simulation.feasible ? "success" : "warning"}>
            {simulation.feasible ? <CheckCircle2 /> : <TriangleAlert />}
            <AlertTitle>
              {simulation.feasible
                ? "The shelf can cover this plan"
                : `${simulation.shortfalls.length} component(s) fall short`}
            </AlertTitle>
            <AlertDescription>
              <Muted>
                {simulation.feasible
                  ? `Enough to repeat the whole plan ${simulation.maxWholePlanRepeats.toLocaleString()} time(s) with what is on hand.`
                  : "Reduce a quantity, drop a product, or log more stock."}
                {simulation.hasActiveRunOverlap
                  ? " Some of this stock sits on bags already feeding runs in flight, which will draw from it too."
                  : ""}
              </Muted>
            </AlertDescription>
          </Alert>

          <div className="flex flex-col gap-2">
            <H3 className="text-body">Per product</H3>
            {simulation.products.map((product) => (
              <div
                key={product.productId}
                className="flex flex-wrap items-center gap-2 text-body-sm"
              >
                <span className="font-mono text-caption text-text-2">
                  {product.sku}
                </span>
                <span className="text-text-1">{product.name}</span>
                <span className="numeric text-text-1">
                  {product.qtyRequested.toLocaleString()} wanted
                </span>
                {product.hasBom ? (
                  <Muted>
                    up to {product.qtyIfAlone.toLocaleString()} if it had the
                    shelf to itself
                  </Muted>
                ) : (
                  <span className="text-caption text-coral-text">
                    no BOM — cannot be planned
                  </span>
                )}
              </div>
            ))}
          </div>

          <Table
            caption="Component demand across the whole plan"
            columns={componentColumns}
            rows={[
              ...simulation.shortfalls,
              ...simulation.demand.filter((row) => row.shortfall === 0),
            ]}
            rowKey={(row) => row.componentId}
            emptyTitle="Nothing to draw"
            emptyDescription="The selected products have no BOM."
          />

          <P className="text-caption text-text-3">
            A check, not a reservation. Nothing is held back, so stock can move
            between running this and starting a run.
          </P>
        </div>
      ) : null}
    </Card>
  );
}
