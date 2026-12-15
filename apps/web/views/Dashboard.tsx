"use client";

import Link from "next/link";
import {
  ArrowRightLeft,
  Boxes,
  CheckCircle2,
  Factory,
  PackageCheck,
  PackageSearch,
  Plus,
  TriangleAlert,
} from "lucide-react";

import { BatchCodeTag } from "@/entities/component-batch";
import { useDashboard } from "@/entities/dashboard";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ROLE_LABELS } from "@/shared/config/roles";
import { INVENTORY_TABS, ROUTES } from "@/shared/config/routes";
import { cn, formatDate } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ErrorStateAlert } from "@/shared/ui/error-alert";
import { PageHeader } from "@/shared/ui/page-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { H3, Muted } from "@/shared/ui/typography";

export default function Dashboard() {
  const { user, role } = useAuth();
  const { summary, isLoading, isError, error, refetch } = useDashboard();

  const canAddBag = role === "ADMIN" || role === "STORE";
  const canStartRun = role === "ADMIN" || role === "PRODUCTION";

  const finishedTotal = summary
    ? summary.finishedStock.reduce((total, row) => total + row.onHand, 0)
    : 0;

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Operations overview"
        description={
          user && role
            ? `Signed in as ${user.name} (${ROLE_LABELS[role]})`
            : undefined
        }
        badge={
          role ? <Badge variant="secondary">{ROLE_LABELS[role]}</Badge> : null
        }
        actions={
          <>
            {canAddBag ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href={`${ROUTES.INVENTORY}/new`}>
                  <Plus />
                  Receive shipment
                </Link>
              </Button>
            ) : null}
            {canStartRun ? (
              <Button size="sm" asChild>
                <Link href={`${ROUTES.PRODUCTION}/new`}>
                  <Factory />
                  Start run
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {isError ? (
        <ErrorStateAlert
          title="Could not load the dashboard"
          message={error}
          onRetry={() => void refetch()}
        />
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      ) : null}

      {summary ? (
        <>
          {/* A run blocked on an empty bag is the most actionable thing on this
              screen, so it leads rather than sitting in a card. */}
          {summary.activeRuns.items.some((run) => run.exhaustedSources > 0) ? (
            <Alert variant="warning">
              <ArrowRightLeft />
              <AlertTitle>
                A production run is waiting on a batch swap
              </AlertTitle>
              <AlertDescription>
                {summary.activeRuns.items
                  .filter((run) => run.exhaustedSources > 0)
                  .map((run) => (
                    <Link
                      key={run.id}
                      href={`${ROUTES.PRODUCTION}/${run.id}`}
                      className="block font-mono text-caption text-text-1 underline-offset-4 hover:underline"
                    >
                      {run.code} — {run.exhaustedSources} batch(es) empty
                    </Link>
                  ))}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="gap-3 border-0 bg-card-fill p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-caption font-medium text-text-2">
                    Low stock
                  </span>
                  <p className="text-[12px] text-text-3">
                    In use, at or below reorder level
                  </p>
                </div>
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    summary.lowStock.count > 0
                      ? "bg-amber-soft text-amber"
                      : "bg-success-tint text-success",
                  )}
                >
                  {summary.lowStock.count > 0 ? (
                    <TriangleAlert className="size-4" aria-hidden />
                  ) : (
                    <CheckCircle2 className="size-4" aria-hidden />
                  )}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span
                  className={cn(
                    "numeric text-[30px] font-bold leading-none tracking-tight",
                    summary.lowStock.count > 0 ? "text-amber" : "text-text-1",
                  )}
                >
                  {summary.lowStock.count}
                </span>
                <Link
                  href={INVENTORY_TABS.COMPONENTS}
                  className="text-caption font-medium text-text-3 transition-colors hover:text-accent"
                >
                  View parts
                </Link>
              </div>
            </Card>

            <Card className="gap-3 border-0 bg-card-fill p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-caption font-medium text-text-2">
                    Runs in progress
                  </span>
                  <p className="text-[12px] text-text-3">
                    Active assembly batches
                  </p>
                </div>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-info-tint text-info">
                  <Factory className="size-4" aria-hidden />
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="numeric text-[30px] font-bold leading-none tracking-tight text-text-1">
                  {summary.activeRuns.count}
                </span>
                <Link
                  href={ROUTES.PRODUCTION}
                  className="text-caption font-medium text-text-3 transition-colors hover:text-accent"
                >
                  Open runs
                </Link>
              </div>
            </Card>

            <Card className="gap-3 border-0 bg-card-fill p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-caption font-medium text-text-2">
                    Finished goods
                  </span>
                  <p className="text-[12px] text-text-3">
                    Units ready in stock
                  </p>
                </div>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-success-tint text-success">
                  <PackageCheck className="size-4" aria-hidden />
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="numeric text-[30px] font-bold leading-none tracking-tight text-success">
                  {finishedTotal.toLocaleString()}
                </span>
                <Link
                  href={ROUTES.PRODUCTS}
                  className="text-caption font-medium text-text-3 transition-colors hover:text-accent"
                >
                  Products
                </Link>
              </div>
            </Card>

            <Card className="gap-3 border-0 bg-card-fill p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-caption font-medium text-text-2">
                    Recent arrivals
                  </span>
                  <p className="text-[12px] text-text-3">
                    Latest logged batches
                  </p>
                </div>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-tint text-accent">
                  <Boxes className="size-4" aria-hidden />
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="numeric text-[30px] font-bold leading-none tracking-tight text-text-1">
                  {summary.recentIntake.length}
                </span>
                <Link
                  href={ROUTES.INVENTORY}
                  className="text-caption font-medium text-text-3 transition-colors hover:text-accent"
                >
                  All batches
                </Link>
              </div>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="gap-0 overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-card-line bg-card-fill px-5 py-3.5">
                <H3>Reorder watchlist</H3>
                <Link
                  href={INVENTORY_TABS.COMPONENTS}
                  className="text-caption font-medium text-accent underline-offset-4 hover:underline"
                >
                  All components
                </Link>
              </div>
              {summary.lowStock.items.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <Muted>All components are above their reorder level.</Muted>
                </div>
              ) : (
                <div className="divide-y divide-card-line">
                  {summary.lowStock.items.map((item) => (
                    <div
                      key={item.componentId}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3 text-body-sm"
                    >
                      <span className="font-mono text-caption text-text-2">
                        {item.sku}
                      </span>
                      <span className="min-w-0 font-medium text-text-1">
                        {item.name}
                        {item.value ? ` ${item.value}` : ""}
                      </span>
                      <span className="numeric ml-auto text-caption text-text-2">
                        {item.onHand.toLocaleString()} /{" "}
                        {item.reorderLevel.toLocaleString()}
                      </span>
                      <Badge variant="warning">
                        <TriangleAlert />
                        short {item.shortfall.toLocaleString()}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="gap-0 overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-card-line bg-card-fill px-5 py-3.5">
                <H3>Runs in progress</H3>
                <Link
                  href={ROUTES.PRODUCTION}
                  className="text-caption font-medium text-accent underline-offset-4 hover:underline"
                >
                  All runs
                </Link>
              </div>
              {summary.activeRuns.items.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <Muted>No production runs are currently open.</Muted>
                </div>
              ) : (
                <div className="divide-y divide-card-line">
                  {summary.activeRuns.items.map((run) => (
                    <Link
                      key={run.id}
                      href={`${ROUTES.PRODUCTION}/${run.id}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3 text-body-sm transition-colors hover:bg-card-hover/70"
                    >
                      <span className="font-mono text-caption font-medium text-text-1">
                        {run.code}
                      </span>
                      <span className="font-mono text-caption text-text-3">
                        {run.productSku}
                      </span>
                      <span className="numeric ml-auto text-text-2">
                        <span className="font-medium text-text-1">
                          {run.goodSoFar}
                        </span>{" "}
                        / {run.plannedQty}
                      </span>
                      {run.exhaustedSources > 0 ? (
                        <Badge variant="warning">needs swap</Badge>
                      ) : (
                        <Badge variant="info">running</Badge>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card className="gap-0 overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-card-line bg-card-fill px-5 py-3.5">
                <H3>Recently added to inventory</H3>
                <Link
                  href={ROUTES.INVENTORY}
                  className="text-caption font-medium text-accent underline-offset-4 hover:underline"
                >
                  All batches
                </Link>
              </div>
              {summary.recentIntake.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <Muted>No component batches logged yet.</Muted>
                </div>
              ) : (
                <div className="divide-y divide-card-line">
                  {summary.recentIntake.map((bag) => (
                    <Link
                      key={bag.id}
                      href={`${ROUTES.TRACE}?code=${encodeURIComponent(bag.code)}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3 text-body-sm transition-colors hover:bg-card-hover/70"
                    >
                      <BatchCodeTag code={bag.code} />
                      <div className="min-w-0">
                        <span className="block truncate font-mono text-caption text-text-1">
                          {bag.componentSku}
                        </span>
                        <span className="block truncate text-caption text-text-3">
                          {bag.manufacturerName}
                        </span>
                      </div>
                      <div className="ml-auto text-right">
                        <span className="numeric block font-medium text-text-1">
                          {bag.qtyReceived.toLocaleString()}
                        </span>
                        <span className="block text-[11.5px] text-text-3">
                          {formatDate(bag.arrivalDate)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card className="gap-0 overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-card-line bg-card-fill px-5 py-3.5">
                <H3>Finished goods</H3>
                <Link
                  href={ROUTES.PRODUCTION}
                  className="text-caption font-medium text-accent underline-offset-4 hover:underline"
                >
                  Production
                </Link>
              </div>
              {summary.finishedStock.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <Muted className="inline-flex items-center gap-1.5">
                    <PackageSearch className="size-4" aria-hidden />
                    Nothing in finished stock yet.
                  </Muted>
                </div>
              ) : (
                <div className="divide-y divide-card-line">
                  {summary.finishedStock.map((row) => (
                    <div
                      key={row.productId}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3 text-body-sm"
                    >
                      <span className="font-mono text-caption text-text-2">
                        {row.sku}
                      </span>
                      <span className="font-medium text-text-1">
                        {row.name}
                      </span>
                      <div className="ml-auto text-right">
                        <span className="numeric block font-medium text-text-1">
                          {row.onHand.toLocaleString()}
                        </span>
                        <span className="block text-[11.5px] text-text-3">
                          {row.subBatchCount} block(s)
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </section>
  );
}
