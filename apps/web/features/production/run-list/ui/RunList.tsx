"use client";

import Link from "next/link";
import { useQueryState } from "nuqs";

import { RunStatusBadge, useProductionRuns, type ProductionRun } from "@/entities/production";
import { ROUTES } from "@/shared/config/routes";
import { formatDate } from "@/shared/lib/utils";
import { InputGroup } from "@/shared/ui/input-group";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";

const columns: readonly TableColumn<ProductionRun>[] = [
  {
    key: "code",
    header: "Run",
    cell: (row) => (
      <Link
        href={`${ROUTES.PRODUCTION}/${row.id}`}
        className="font-mono text-caption text-accent underline-offset-4 hover:underline"
      >
        {row.code}
      </Link>
    ),
  },
  { key: "status", header: "Status", cell: (row) => <RunStatusBadge status={row.status} /> },
  {
    key: "product",
    header: "Product",
    cell: (row) => (
      <span className="flex flex-col">
        <span className="font-mono text-caption text-text-2">{row.product.sku}</span>
        <span>{row.product.name}</span>
      </span>
    ),
  },
  {
    key: "plannedQty",
    header: "Planned",
    numeric: true,
    cell: (row) => row.plannedQty.toLocaleString(),
  },
  {
    key: "goodQtyTotal",
    header: "Good",
    numeric: true,
    cell: (row) => row.goodQtyTotal.toLocaleString(),
  },
  {
    key: "scrapQtyTotal",
    header: "Scrap",
    numeric: true,
    cell: (row) => row.scrapQtyTotal.toLocaleString(),
  },
  {
    key: "subBatchCount",
    header: "Sub-batches",
    numeric: true,
    cell: (row) => row.subBatchCount.toLocaleString(),
  },
  {
    key: "startedAt",
    header: "Started",
    cell: (row) =>
      row.startedAt ? formatDate(row.startedAt) : <span className="text-text-3">—</span>,
  },
];

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

export function RunList() {
  const [status, setStatus] = useQueryState("status", { defaultValue: "" });
  const [pageParam, setPageParam] = useQueryState("page", { defaultValue: "1" });
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);

  const { runs, meta, isLoading, isFetching, isError, error, refetch } = useProductionRuns({
    page,
    limit: 20,
    status: status === "" ? undefined : status,
  });

  return (
    <div className="flex flex-col gap-4">
      <InputGroup
        label="Status"
        type="select"
        options={STATUS_OPTIONS}
        value={status}
        onValueChange={(next) => {
          void setStatus(next === "" ? null : next);
          void setPageParam(null);
        }}
        className="max-w-xs"
      />

      <Table
        caption="Production runs"
        columns={columns}
        rows={runs}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error ?? undefined}
        onRetry={() => void refetch()}
        emptyTitle="No production runs yet"
        emptyDescription="Start a run by picking a product and a batch for each of its components."
        footer={
          meta ? (
            <Pagination
              meta={meta}
              isLoading={isFetching}
              onPageChange={(next) => void setPageParam(next === 1 ? null : String(next))}
            />
          ) : null
        }
      />
    </div>
  );
}
