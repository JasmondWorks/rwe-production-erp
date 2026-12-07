"use client";

import { useState } from "react";
import { useQueryState } from "nuqs";
import { Plus, Truck } from "lucide-react";

import { distributorHooks } from "@/entities/distributor";
import {
  useCreateShipment,
  useFinishedStock,
  useShipments,
  type Shipment,
} from "@/entities/shipment";
import { useAuth } from "@/shared/auth/AuthProvider";
import { formatDate } from "@/shared/lib/utils";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { InputGroup } from "@/shared/ui/input-group";
import Modal from "@/shared/ui/modal";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";
import { toast } from "@/shared/ui/toast";
import { H1, H3, Muted, P } from "@/shared/ui/typography";

const columns: readonly TableColumn<Shipment>[] = [
  {
    key: "code",
    header: "Shipment",
    cell: (row) => <span className="font-mono text-caption">{row.code}</span>,
  },
  { key: "distributor", header: "Distributor", cell: (row) => row.distributor.name },
  {
    key: "reference",
    header: "Reference",
    cell: (row) =>
      row.reference ? (
        <span className="font-mono text-caption text-text-2">{row.reference}</span>
      ) : (
        <span className="text-text-3">—</span>
      ),
  },
  { key: "shippedAt", header: "Shipped", cell: (row) => formatDate(row.shippedAt) },
  {
    key: "lineCount",
    header: "Blocks",
    numeric: true,
    cell: (row) => row.lineCount.toLocaleString(),
  },
  {
    key: "totalQty",
    header: "Units",
    numeric: true,
    cell: (row) => row.totalQty.toLocaleString(),
  },
];

export default function Shipments() {
  const { role } = useAuth();
  // Only ADMIN and PRODUCTION create shipments (FRD section 2).
  const canShip = role === "ADMIN" || role === "PRODUCTION";

  const [pageParam, setPageParam] = useQueryState("page", { defaultValue: "1" });
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);

  const list = useShipments({ page, limit: 20 });
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <H1 className="text-card-title">Shipments</H1>
          <Muted>
            Units leave as sub-batches, because that code is what is printed on
            them.
          </Muted>
        </div>
        {canShip ? (
          <Button size="sm" onClick={() => setIsOpen(true)}>
            <Plus />
            Record shipment
          </Button>
        ) : null}
      </div>

      <Table
        caption="Shipments"
        columns={columns}
        rows={list.shipments}
        rowKey={(row) => row.id}
        isLoading={list.isLoading}
        isError={list.isError}
        errorMessage={list.error ?? undefined}
        onRetry={() => void list.refetch()}
        emptyTitle="Nothing shipped yet"
        emptyDescription="Finished units become shippable as soon as a sub-batch is closed."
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

      <FinishedStockPanel />

      {isOpen ? <RecordShipmentModal onClose={() => setIsOpen(false)} /> : null}
    </section>
  );
}

function FinishedStockPanel() {
  const { rows, isLoading } = useFinishedStock({ availableOnly: "true", limit: 50 });

  return (
    <Card>
      <div className="flex flex-col gap-1">
        <H3>Available to ship</H3>
        <Muted>
          Finished units by sub-batch. Remaining is derived from the ledger, not
          a stored counter.
        </Muted>
      </div>

      {isLoading ? (
        <Muted>Loading…</Muted>
      ) : rows.length === 0 ? (
        <Muted>No finished units in stock.</Muted>
      ) : (
        <div className="flex flex-col gap-1">
          {rows.map((row) => (
            <div
              key={row.subBatchId}
              className="flex flex-wrap items-center gap-2 text-body-sm"
            >
              <span className="font-mono text-caption text-text-1">{row.subBatchCode}</span>
              <span className="font-mono text-caption text-text-2">{row.product.sku}</span>
              <Muted className="ml-auto">
                {row.goodQty} made · {row.shippedQty} shipped
              </Muted>
              <span className="numeric text-text-1">{row.remaining} left</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/** Mounted only while open, so each open starts clean. */
function RecordShipmentModal({ onClose }: { onClose: () => void }) {
  const { createShipment, isCreating } = useCreateShipment();
  const distributors = distributorHooks.useGetAll({ isActive: "true", limit: 100 });
  const available = useFinishedStock({ availableOnly: "true", limit: 100 });

  const [distributorId, setDistributorId] = useState("");
  const [reference, setReference] = useState("");
  /** subBatchId -> quantity */
  const [lines, setLines] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const chosen = Object.entries(lines)
    .map(([subBatchId, raw]) => ({ subBatchId, qty: Number.parseInt(raw, 10) || 0 }))
    .filter((line) => line.qty > 0);

  const totalUnits = chosen.reduce((sum, line) => sum + line.qty, 0);

  const onConfirm = async () => {
    setError(null);
    if (!distributorId) return setError("Pick a distributor.");
    if (chosen.length === 0) return setError("Enter a quantity for at least one block.");

    // Caught client-side too, so the obvious mistake does not need a round trip.
    const over = chosen.find((line) => {
      const row = available.rows.find((r) => r.subBatchId === line.subBatchId);
      return row ? line.qty > row.remaining : false;
    });
    if (over) {
      const row = available.rows.find((r) => r.subBatchId === over.subBatchId);
      return setError(
        `${row?.subBatchCode}: only ${row?.remaining} unit(s) available.`,
      );
    }

    try {
      const shipment = await createShipment({
        distributorId,
        reference: reference || undefined,
        lines: chosen,
      });
      toast.success(`${shipment.code} recorded — ${shipment.totalQty} units`);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not record the shipment");
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Record a shipment"
      subtitle="Pick a distributor, then how many units from each block."
      className="sm:max-w-[680px]"
      cancelText="Cancel"
      confirmText={isCreating ? "Recording…" : `Ship ${totalUnits} unit(s)`}
      isConfirmDisabled={isCreating || chosen.length === 0}
      onConfirm={() => void onConfirm()}
    >
      <div className="flex flex-col gap-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <InputGroup
          label="Distributor"
          type="select"
          required
          placeholder={distributors.isLoading ? "Loading…" : "Who receives this"}
          options={distributors.items.map((d) => ({ value: d.id, label: d.name }))}
          value={distributorId}
          onValueChange={setDistributorId}
        />

        <InputGroup
          label="Reference"
          placeholder="PO-5521"
          value={reference}
          onValueChange={setReference}
        />

        <div className="flex flex-col gap-2">
          <H3 className="text-body">Blocks to ship</H3>
          {available.isLoading ? (
            <Muted>Loading finished stock…</Muted>
          ) : available.rows.length === 0 ? (
            <Muted>No finished units available.</Muted>
          ) : (
            available.rows.map((row) => (
              <div
                key={row.subBatchId}
                className="flex flex-wrap items-end gap-3 rounded-md border border-card-line p-3"
              >
                <div className="flex flex-1 flex-col">
                  <span className="font-mono text-caption text-text-1">
                    {row.subBatchCode}
                  </span>
                  <Muted>
                    {row.product.sku} · {row.remaining} available
                  </Muted>
                </div>
                <InputGroup
                  label="Units"
                  type="number"
                  min={0}
                  max={row.remaining}
                  value={lines[row.subBatchId] ?? ""}
                  onValueChange={(next) =>
                    setLines((current) => ({ ...current, [row.subBatchId]: next }))
                  }
                  inputClassName="w-28"
                />
              </div>
            ))
          )}
        </div>

        <P className="text-caption text-text-3">
          <Truck className="mr-1 inline size-3.5" />
          Shipments are immutable — a correction is a finished-stock adjustment.
        </P>
      </div>
    </Modal>
  );
}
