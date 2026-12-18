"use client";

import { useState } from "react";
import { Save, Trash2 } from "lucide-react";

import { componentHooks } from "@/entities/component";
import { usePutBom, type ProductDetail } from "@/entities/product";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { InputGroup } from "@/shared/ui/input-group";
import { Table, type TableColumn } from "@/shared/ui/Table";
import { toast } from "@/shared/ui/toast";
import { H3, Muted } from "@/shared/ui/typography";
import { PICKER_LIMIT } from "@/shared/api/picker-limit";
import { ErrorStateAlert } from "@/shared/ui/error-alert";

interface BomLine {
  componentId: string;
  qtyPerUnit: number;
}

/**
 * The BOM editor. PUT replaces the whole list in one request, so the editor
 * holds a draft and saves it entire — there is no per-line endpoint to drift
 * out of sync with.
 *
 * Existing production runs are unaffected: each carries its own BOM snapshot.
 */
export function BomEditor({ product }: { product: ProductDetail }) {
  const { putBom, isSaving } = usePutBom();
  const components = componentHooks.useGetAll({ isActive: "true", limit: PICKER_LIMIT });

  // Seeded from the product; the saved BOM is the source of truth, this is a
  // draft until saved.
  const [draft, setDraft] = useState<BomLine[]>(
    product.bom.map((line) => ({
      componentId: line.componentId,
      qtyPerUnit: line.qtyPerUnit,
    })),
  );
  const [error, setError] = useState<string | null>(null);

  const chosen = new Set(draft.map((line) => line.componentId));
  const available = components.items.filter((component) => !chosen.has(component.id));

  const byId = new Map(components.items.map((component) => [component.id, component]));

  const onSave = async () => {
    setError(null);
    const incomplete = draft.some((line) => !line.componentId || line.qtyPerUnit < 1);
    if (incomplete) {
      setError("Every line needs a component and a quantity of at least 1.");
      return;
    }

    try {
      await putBom({ id: product.id, items: draft });
      toast.success(
        draft.length === 0 ? "BOM cleared" : `BOM saved — ${draft.length} line(s)`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the BOM");
    }
  };

  const columns: readonly TableColumn<BomLine & { index: number }>[] = [
    {
      key: "component",
      header: "Component",
      cell: (line) => {
        const component = byId.get(line.componentId);
        return component ? (
          <span className="flex flex-col">
            <span className="font-mono text-caption text-text-2">{component.sku}</span>
            <span>
              {component.name}
              {component.value ? ` ${component.value}` : ""}
            </span>
          </span>
        ) : (
          <Muted>Unknown component</Muted>
        );
      },
    },
    {
      key: "qtyPerUnit",
      header: "Per unit",
      numeric: true,
      cell: (line) => (
        <InputGroup
          type="number"
          min={1}
          value={String(line.qtyPerUnit)}
          onValueChange={(next) =>
            setDraft((current) =>
              current.map((entry, index) =>
                index === line.index
                  ? { ...entry, qtyPerUnit: Number.parseInt(next, 10) || 0 }
                  : entry,
              ),
            )
          }
          inputClassName="w-24"
        />
      ),
    },
    {
      key: "onHand",
      header: "On hand",
      numeric: true,
      cell: (line) => (byId.get(line.componentId)?.onHand ?? 0).toLocaleString(),
    },
    {
      key: "units",
      header: "Covers",
      numeric: true,
      cell: (line) => {
        const onHand = byId.get(line.componentId)?.onHand ?? 0;
        return line.qtyPerUnit > 0
          ? `${Math.floor(onHand / line.qtyPerUnit).toLocaleString()} units`
          : "—";
      },
    },
    {
      key: "actions",
      header: "",
      cell: (line) => (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Remove line"
          onClick={() =>
            setDraft((current) => current.filter((_, index) => index !== line.index))
          }
        >
          <Trash2 />
        </Button>
      ),
    },
  ];

  return (
    <Card>
      <div className="flex flex-col gap-1">
        <H3>Bill of materials</H3>
        <Muted>
          What one unit needs. Saving replaces the whole list; runs already in
          flight keep their own snapshot.
        </Muted>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {/* Without this a failed component list is just an empty "add a line"
          picker, with nothing saying the request failed. */}
      {components.isError ? (
        <ErrorStateAlert
          title="Could not load the component list"
          message={components.error}
          onRetry={() => void components.refetch()}
        />
      ) : null}

      <Table
        caption={`BOM for ${product.sku}`}
        columns={columns}
        rows={draft.map((line, index) => ({ ...line, index }))}
        rowKey={(line) => `${line.componentId}-${line.index}`}
        emptyTitle="No components yet"
        emptyDescription="A product needs a BOM before a production run can start."
      />

      <div className="flex flex-wrap items-end gap-3">
        <InputGroup
          label="Add a component"
          type="combobox"
          allowCreate={false}
          placeholder={
            components.isLoading
              ? "Loading…"
              : available.length === 0
                ? "All components are on the BOM"
                : "Search by SKU or name"
          }
          options={available.map((component) => ({
            value: component.id,
            label: component.value
              ? `${component.sku} — ${component.name} ${component.value}`
              : `${component.sku} — ${component.name}`,
          }))}
          value=""
          onValueChange={(next) => {
            // The combobox also fires this on every keystroke of a search
            // query; only an id that matches an available component is an
            // actual pick, not a value still being typed.
            const picked = available.find((component) => component.id === next);
            if (!picked) return;
            setDraft((current) => [
              ...current,
              { componentId: picked.id, qtyPerUnit: 1 },
            ]);
          }}
          className="max-w-sm"
        />
      </div>

      <div className="flex items-center gap-3 border-t border-card-line pt-4">
        <Button onClick={() => void onSave()} isLoading={isSaving}>
          <Save />
          {isSaving ? "Saving…" : "Save BOM"}
        </Button>
        <Muted>
          {draft.length} line(s).
          {product.buildableUnits !== null
            ? ` Saved BOM covers ${product.buildableUnits} units from total stock.`
            : ""}
        </Muted>
      </div>
    </Card>
  );
}
