"use client";

import Link from "next/link";

import { useState } from "react";
import { useQueryState } from "nuqs";
import { Plus, Printer, ScanLine } from "lucide-react";

import {
  BatchCodeTag,
  isNestedPlacement,
  useAdjustComponentBatch,
  useComponentBatches,
  useMoveComponentBatch,
  type ComponentBatch,
} from "@/entities/component-batch";
import { PlacementFields } from "@/entities/storage";
import { ReprintLabelModal } from "@/features/inventory/reprint-label";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ROUTES } from "@/shared/config/routes";
import { formatPlacement } from "@/shared/lib/placement";
import { formatDate } from "@/shared/lib/utils";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";
import { toast } from "@/shared/ui/toast";
import { Muted, P } from "@/shared/ui/typography";

const REASONS = [
  { value: "COUNT_CORRECTION", label: "Count correction" },
  { value: "DAMAGED", label: "Damaged" },
  { value: "LOST", label: "Lost" },
  { value: "FOUND", label: "Found" },
  { value: "OTHER", label: "Other" },
];

/**
 * Stock is a list of BATCHES, not a list of quantities.
 *
 * The search box accepts the code printed on a label, which is how a
 * storekeeper standing at a shelf actually looks something up.
 */
export function BatchesPanel() {
  const { role } = useAuth();
  const canAdjust = role === "ADMIN" || role === "STORE";

  const [search, setSearch] = useQueryState("q", { defaultValue: "" });
  const [pageParam, setPageParam] = useQueryState("page", { defaultValue: "1" });
  const [hideEmpty, setHideEmpty] = useState(true);
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);
  const trimmed = search.trim();

  const list = useComponentBatches({
    page,
    limit: 20,
    q: trimmed === "" ? undefined : trimmed,
    hasStock: hideEmpty ? "true" : undefined,
    sort: "arrivalDate",
    dir: "desc",
  });

  const [adjusting, setAdjusting] = useState<ComponentBatch | null>(null);
  const [moving, setMoving] = useState<ComponentBatch | null>(null);
  /**
   * Reprinting is not an admin action: a label falls off a bag and whoever is
   * at the shelf needs another, so it sits outside the canAdjust gate. It
   * changes nothing — the row already carries every field the label shows.
   */
  const [printing, setPrinting] = useState<ComponentBatch | null>(null);

  const columns: readonly TableColumn<ComponentBatch>[] = [
    {
      key: "code",
      header: "Batch",
      // On a phone the printed code leads the card — it is what the operator
      // is holding and what every later step refers to.
      primary: true,
      cell: (row) => <BatchCodeTag code={row.code} />,
    },
    {
      key: "component",
      header: "Component",
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-mono text-caption text-text-2">{row.component.sku}</span>
          <span>
            {row.component.name}
            {row.component.value ? ` ${row.component.value}` : ""}
          </span>
        </span>
      ),
    },
    {
      key: "manufacturer",
      header: "Made by",
      cell: (row) =>
        row.manufacturer?.name ?? <span className="text-text-3">Unknown</span>,
    },
    {
      key: "lotRef",
      header: "Lot",
      cell: (row) =>
        row.lotRef ? (
          <span className="font-mono text-caption">{row.lotRef}</span>
        ) : (
          <span className="text-text-3">—</span>
        ),
    },
    {
      key: "placement",
      header: "Store location",
      className: "whitespace-nowrap",
      cell: (row) => formatPlacement(row) ?? <span className="text-text-3">—</span>,
    },
    {
      key: "shipmentCode",
      header: "Shipment",
      cell: (row) =>
        row.shipmentCode ? (
          <span className="font-mono text-caption whitespace-nowrap">{row.shipmentCode}</span>
        ) : (
          <span className="text-text-3">—</span>
        ),
    },
    {
      key: "arrivalDate",
      header: "Arrived",
      // A date split across two lines reads as two facts.
      className: "whitespace-nowrap",
      cell: (row) => formatDate(row.arrivalDate),
    },
    {
      key: "bags",
      header: "Bags",
      numeric: true,
      cell: (row) => row.bags.length,
    },
    {
      key: "qtyRemaining",
      header: "Remaining",
      numeric: true,
      cell: (row) => row.qtyRemaining.toLocaleString(),
    },
    {
      key: "qtyReceived",
      header: "Received",
      numeric: true,
      cell: (row) => row.qtyReceived.toLocaleString(),
    },
    {
      key: "status",
      header: "",
      // The badge speaks for itself in a table column; a card row needs a name.
      mobileLabel: "Status",
      cell: (row) =>
        row.isExhausted ? <Badge variant="secondary">Empty</Badge> : <Badge>In stock</Badge>,
    },
    {
      key: "actions",
      header: "",
      cell: (row) => (
        <span className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Reprint labels for ${row.code}`}
            onClick={() => setPrinting(row)}
          >
            <Printer />
            Label
          </Button>
          {canAdjust ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => setMoving(row)}>
                Move
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setAdjusting(row)}>
                Adjust
              </Button>
            </>
          ) : null}
        </span>
      ),
    },
  ];

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <Muted className="max-w-prose">
          Every batch on the shelf. Search by the code printed on a label, by
          shipment, or by component SKU.
        </Muted>
        {canAdjust ? (
          <Button asChild size="sm">
            <Link href={ROUTES.INVENTORY_NEW}>
              <Plus />
              Add to inventory
            </Link>
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <InputGroup
          label="Search"
          placeholder="CB-2026-0001, a lot ref, or a SKU"
          iconLeft={<ScanLine className="size-4" />}
          value={search}
          onValueChange={(next) => {
            void setSearch(next === "" ? null : next);
            void setPageParam(null);
          }}
          className="w-full sm:w-80"
          inputClassName="font-mono"
        />
        <InputGroup
          label="Hide empty batches"
          type="checkbox"
          value={hideEmpty}
          onCheckedChange={(next) => {
            setHideEmpty(next === true);
            void setPageParam(null);
          }}
        />
      </div>

      <Table
        caption="Component batches"
        columns={columns}
        rows={list.batches}
        rowKey={(row) => row.id}
        isLoading={list.isLoading}
        isError={list.isError}
        errorMessage={list.error ?? undefined}
        onRetry={() => void list.refetch()}
        emptyTitle="No batches match"
        emptyDescription="Receive a shipment to put stock on the shelf."
        footer={
          list.meta ? (
            <Pagination
              meta={list.meta}
              isLoading={list.isFetching}
              onPageChange={(next) => void setPageParam(next === 1 ? null : String(next))}
            />
          ) : null
        }
      />

      {adjusting ? (
        <AdjustBatchModal batch={adjusting} onClose={() => setAdjusting(null)} />
      ) : null}
      {moving ? <MoveBatchModal batch={moving} onClose={() => setMoving(null)} /> : null}

      {printing ? (
        <ReprintLabelModal batch={printing} onClose={() => setPrinting(null)} />
      ) : null}
    </section>
  );
}

/** Mounted only while open, so each open starts from the defaults. */
function AdjustBatchModal({
  batch,
  onClose,
}: {
  batch: ComponentBatch;
  onClose: () => void;
}) {
  const { adjust, isAdjusting } = useAdjustComponentBatch();
  const [direction, setDirection] = useState("DECREASE");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("COUNT_CORRECTION");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const amount = Number.parseInt(qty, 10) || 0;
  const needsNote = reason === "OTHER";

  const onConfirm = async () => {
    setError(null);
    if (amount < 1) return setError("Enter a quantity of at least 1.");
    if (needsNote && note.trim().length < 5) {
      return setError("A note is required when the reason is Other.");
    }

    try {
      const updated = await adjust({
        id: batch.id,
        direction: direction as "INCREASE" | "DECREASE",
        qty: amount,
        reason: reason as "COUNT_CORRECTION",
        note: note || undefined,
      });
      toast.success(
        direction === "INCREASE"
          ? `New batch ${updated.code} created for the extra stock`
          : `${batch.code} reduced to ${updated.qtyRemaining}`,
      );
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not adjust the batch");
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Adjust ${batch.code}`}
      subtitle={`${batch.component.sku} · ${batch.qtyRemaining.toLocaleString()} currently on the shelf`}
      cancelText="Cancel"
      confirmText={isAdjusting ? "Saving…" : "Record adjustment"}
      isConfirmDisabled={isAdjusting || amount < 1}
      onConfirm={() => void onConfirm()}
    >
      <div className="flex flex-col gap-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <InputGroup
          label="Direction"
          type="radio"
          options={[
            {
              label: "Decrease",
              value: "DECREASE",
              description: "Takes stock off this batch",
            },
            {
              label: "Increase",
              value: "INCREASE",
              description: "Creates a NEW batch with its own label — received quantity is never rewritten",
            },
          ]}
          value={direction}
          onValueChange={setDirection}
        />

        <InputGroup
          label="Quantity"
          type="number"
          min={1}
          required
          value={qty}
          onValueChange={setQty}
        />

        <InputGroup
          label="Reason"
          type="select"
          required
          options={REASONS}
          value={reason}
          onValueChange={setReason}
        />

        <InputGroup
          label="Note"
          type="textarea"
          required={needsNote}
          helpText={needsNote ? "Required when the reason is Other." : undefined}
          value={note}
          onValueChange={setNote}
        />

        <P className="text-caption text-text-3">
          Adjustments are ledger entries — nothing is edited or deleted.
        </P>
      </div>
    </Modal>
  );
}

/** Mounted only while open, so each open starts from where the batch is now. */
function MoveBatchModal({
  batch,
  onClose,
}: {
  batch: ComponentBatch;
  onClose: () => void;
}) {
  const { move, isMoving } = useMoveComponentBatch();
  const [placement, setPlacement] = useState({
    rack: batch.rack ?? "",
    location: batch.location ?? "",
    bin: batch.bin ?? "",
  });
  const [error, setError] = useState<string | null>(null);

  const onConfirm = async () => {
    setError(null);
    const trimmed = {
      rack: placement.rack.trim(),
      location: placement.location.trim(),
      bin: placement.bin.trim(),
    };
    if (!isNestedPlacement(trimmed)) {
      return setError("A bin needs its location, and a location needs its rack.");
    }

    try {
      await move({ id: batch.id, ...trimmed });
      toast.success(`${batch.code} location updated`);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not move the batch");
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Move ${batch.code}`}
      subtitle="Where this batch sits in the store"
      cancelText="Cancel"
      confirmText={isMoving ? "Saving…" : "Save location"}
      isConfirmDisabled={isMoving}
      onConfirm={() => void onConfirm()}
    >
      <div className="flex flex-col gap-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <PlacementFields area="STORE" value={placement} onChange={setPlacement} />
      </div>
    </Modal>
  );
}
