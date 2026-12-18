"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";
import { Trash2 } from "lucide-react";

import { componentHooks } from "@/entities/component";
import { PICKER_LIMIT } from "@/shared/api/picker-limit";
import { ErrorStateAlert } from "@/shared/ui/error-alert";
import { InputGroup } from "@/shared/ui/input-group";
import { Table, type TableColumn } from "@/shared/ui/Table";
import { Button } from "@/shared/ui/button";
import { Muted } from "@/shared/ui/typography";

export interface BomLine {
  componentId: string;
  qtyPerUnit: number;
}

/**
 * The draft BOM table + "add a component" search, with no save behaviour of
 * its own — the caller owns the draft state and decides what happens with it
 * (saved immediately against an existing product, or held until a new
 * product is created together with its first BOM).
 *
 * Split out of `BomEditor` so the product-creation wizard's BOM step can
 * reuse the exact same picker and table without an existing product to save
 * against yet.
 */
export function BomLinesEditor({
  caption,
  draft,
  setDraft,
  footer,
}: {
  caption: string;
  draft: readonly BomLine[];
  setDraft: Dispatch<SetStateAction<BomLine[]>>;
  footer?: ReactNode;
}) {
  const components = componentHooks.useGetAll({ isActive: "true", limit: PICKER_LIMIT });

  const chosen = new Set(draft.map((line) => line.componentId));
  const available = components.items.filter((component) => !chosen.has(component.id));
  const byId = new Map(components.items.map((component) => [component.id, component]));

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
          onClick={() => setDraft((current) => current.filter((_, index) => index !== line.index))}
        >
          <Trash2 />
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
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
        caption={caption}
        columns={columns}
        rows={draft.map((line, index) => ({ ...line, index }))}
        rowKey={(line) => `${line.componentId}-${line.index}`}
        emptyTitle="No components yet"
        emptyDescription="A product needs a BOM before a production run can start."
      />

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
          setDraft((current) => [...current, { componentId: picked.id, qtyPerUnit: 1 }]);
        }}
        className="max-w-sm"
      />

      {footer}
    </div>
  );
}
