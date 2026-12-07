"use client";

import Link from "next/link";
import { useQueryState } from "nuqs";
import { Search } from "lucide-react";

import { useDeliveries, type Delivery } from "@/entities/delivery";
import { ROUTES } from "@/shared/config/routes";
import { formatDate } from "@/shared/lib/utils";
import { InputGroup } from "@/shared/ui/input-group";
import { Pagination, Table, type TableColumn } from "@/shared/ui/Table";

const columns: readonly TableColumn<Delivery>[] = [
  {
    key: "code",
    header: "Delivery",
    cell: (row) => (
      <Link
        href={`${ROUTES.DELIVERIES}/${row.id}`}
        className="font-mono text-caption text-accent underline-offset-4 hover:underline"
      >
        {row.code}
      </Link>
    ),
  },
  { key: "supplier", header: "Supplier", cell: (row) => row.supplier.name },
  {
    key: "reference",
    header: "Their ref",
    cell: (row) =>
      row.reference ? (
        <span className="font-mono text-caption text-text-2">{row.reference}</span>
      ) : (
        <span className="text-text-3">—</span>
      ),
  },
  {
    key: "arrivalDate",
    header: "Arrived",
    cell: (row) => formatDate(row.arrivalDate),
  },
  {
    key: "batchCount",
    header: "Bags",
    numeric: true,
    cell: (row) => row.batchCount.toLocaleString(),
  },
  {
    key: "totalQty",
    header: "Total qty",
    numeric: true,
    cell: (row) => row.totalQty.toLocaleString(),
  },
];

export function DeliveryList() {
  const [search, setSearch] = useQueryState("q", { defaultValue: "" });
  const [pageParam, setPageParam] = useQueryState("page", { defaultValue: "1" });
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);
  const trimmed = search.trim();

  const { deliveries, meta, isLoading, isFetching, isError, error, refetch } =
    useDeliveries({ page, limit: 20, q: trimmed === "" ? undefined : trimmed });

  return (
    <div className="flex flex-col gap-4">
      <InputGroup
        label="Search"
        placeholder="Delivery code or their reference"
        iconLeft={<Search className="size-4" />}
        value={search}
        onValueChange={(next) => {
          void setSearch(next === "" ? null : next);
          void setPageParam(null);
        }}
        className="max-w-sm"
      />

      <Table
        caption="Deliveries"
        columns={columns}
        rows={deliveries}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error ?? undefined}
        onRetry={() => void refetch()}
        emptyTitle="No deliveries yet"
        emptyDescription="Record an arrival to create the bags it contained."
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
