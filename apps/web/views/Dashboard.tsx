"use client";

import Link from "next/link";
import { ArrowRightLeft, PackageSearch, TriangleAlert } from "lucide-react";

import { useDashboard } from "@/entities/dashboard";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ROLE_LABELS } from "@/shared/config/roles";
import { INVENTORY_TABS, ROUTES } from "@/shared/config/routes";
import { formatDate } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Card, CardContent, CardHeader } from "@/shared/ui/card";
import { ErrorStateAlert } from "@/shared/ui/error-alert";
import { Skeleton } from "@/shared/ui/skeleton";
import { H1, H3, H6, Muted } from "@/shared/ui/typography";

export default function Dashboard() {
  const { user, role } = useAuth();
  const { summary, isLoading, isError, error, refetch } = useDashboard();

  return (
    <section className="flex flex-col gap-6">
      <div>
        <H1 className="text-h3 md:text-h2">
          Welcome back{user ? `, ${user.name.split(" ")[0]}` : ""}
        </H1>
        <Muted>{role ? `Signed in as ${ROLE_LABELS[role]}.` : null}</Muted>
      </div>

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
            <Skeleton key={index} className="h-28 w-full" />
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
              <AlertTitle>A production run is waiting on a batch swap</AlertTitle>
              <AlertDescription>
                {summary.activeRuns.items
                  .filter((run) => run.exhaustedSources > 0)
                  .map((run) => (
                    <Link
                      key={run.id}
                      href={`${ROUTES.PRODUCTION}/${run.id}`}
                      className="block text-text-1 underline-offset-4 hover:underline"
                    >
                      {run.code} — {run.exhaustedSources} batch(es) empty
                    </Link>
                  ))}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="gap-1">
              <CardHeader>
                <H6>Low stock</H6>
                <Muted>At or below reorder level</Muted>
              </CardHeader>
              <CardContent>
                <span
                  className={`numeric text-h3 ${
                    summary.lowStock.count > 0 ? "text-amber" : "text-text-1"
                  }`}
                >
                  {summary.lowStock.count}
                </span>
              </CardContent>
            </Card>

            <Card className="gap-1">
              <CardHeader>
                <H6>Runs in progress</H6>
                <Muted>Currently producing</Muted>
              </CardHeader>
              <CardContent>
                <span className="numeric text-h3 text-text-1">
                  {summary.activeRuns.count}
                </span>
              </CardContent>
            </Card>

            <Card className="gap-1">
              <CardHeader>
                <H6>Finished goods</H6>
                <Muted>Units in stock</Muted>
              </CardHeader>
              <CardContent>
                <span className="numeric text-h3 text-accent">
                  {summary.finishedStock
                    .reduce((total, row) => total + row.onHand, 0)
                    .toLocaleString()}
                </span>
              </CardContent>
            </Card>

            <Card className="gap-1">
              <CardHeader>
                <H6>Recent arrivals</H6>
                <Muted>Bags logged in</Muted>
              </CardHeader>
              <CardContent>
                <span className="numeric text-h3 text-text-1">
                  {summary.recentIntake.length}
                </span>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <div className="flex items-center justify-between">
                <H3>Order these</H3>
                <Link
                  href={INVENTORY_TABS.COMPONENTS}
                  className="text-caption text-accent underline-offset-4 hover:underline"
                >
                  All components
                </Link>
              </div>
              {summary.lowStock.items.length === 0 ? (
                <Muted>Nothing is below its reorder level.</Muted>
              ) : (
                <div className="flex flex-col gap-1">
                  {summary.lowStock.items.map((item) => (
                    <div
                      key={item.componentId}
                      className="flex flex-wrap items-center gap-2 text-body-sm"
                    >
                      <span className="font-mono text-caption text-text-2">{item.sku}</span>
                      <span className="text-text-1">
                        {item.name}
                        {item.value ? ` ${item.value}` : ""}
                      </span>
                      <span className="numeric ml-auto text-text-2">
                        {item.onHand.toLocaleString()} / {item.reorderLevel.toLocaleString()}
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

            <Card>
              <div className="flex items-center justify-between">
                <H3>Runs in progress</H3>
                <Link
                  href={ROUTES.PRODUCTION}
                  className="text-caption text-accent underline-offset-4 hover:underline"
                >
                  All runs
                </Link>
              </div>
              {summary.activeRuns.items.length === 0 ? (
                <Muted>No runs in progress.</Muted>
              ) : (
                <div className="flex flex-col gap-1">
                  {summary.activeRuns.items.map((run) => (
                    <Link
                      key={run.id}
                      href={`${ROUTES.PRODUCTION}/${run.id}`}
                      className="flex flex-wrap items-center gap-2 rounded-md px-1 py-1 text-body-sm hover:bg-card-hover"
                    >
                      <span className="font-mono text-caption text-text-1">{run.code}</span>
                      <span className="font-mono text-caption text-text-2">
                        {run.productSku}
                      </span>
                      <span className="numeric ml-auto text-text-2">
                        {run.goodSoFar} / {run.plannedQty}
                      </span>
                      {run.exhaustedSources > 0 ? (
                        <Badge variant="warning">needs swap</Badge>
                      ) : null}
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <H3>Recently added to inventory</H3>
                <Link
                  href={ROUTES.INVENTORY}
                  className="text-caption text-accent underline-offset-4 hover:underline"
                >
                  All bags
                </Link>
              </div>
              {summary.recentIntake.length === 0 ? (
                <Muted>Nothing logged in yet.</Muted>
              ) : (
                <div className="flex flex-col gap-1">
                  {summary.recentIntake.map((bag) => (
                    <Link
                      key={bag.id}
                      href={`${ROUTES.TRACE}?code=${encodeURIComponent(bag.code)}`}
                      className="flex flex-wrap items-center gap-2 rounded-md px-1 py-1 text-body-sm hover:bg-card-hover"
                    >
                      <span className="font-mono text-caption text-text-1">{bag.code}</span>
                      <span className="text-text-2">
                        {bag.componentSku} · {bag.manufacturerName}
                      </span>
                      <Muted className="ml-auto">{formatDate(bag.arrivalDate)}</Muted>
                      <span className="numeric text-text-2">
                        {bag.qtyReceived.toLocaleString()}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <H3>Finished goods</H3>
                <Link
                  href={ROUTES.PRODUCTION}
                  className="text-caption text-accent underline-offset-4 hover:underline"
                >
                  Production
                </Link>
              </div>
              {summary.finishedStock.length === 0 ? (
                <Muted>
                  <PackageSearch className="mr-1 inline size-4" />
                  Nothing in finished stock yet.
                </Muted>
              ) : (
                <div className="flex flex-col gap-1">
                  {summary.finishedStock.map((row) => (
                    <div
                      key={row.productId}
                      className="flex flex-wrap items-center gap-2 text-body-sm"
                    >
                      <span className="font-mono text-caption text-text-2">{row.sku}</span>
                      <span className="text-text-1">{row.name}</span>
                      <span className="numeric ml-auto text-text-1">
                        {row.onHand.toLocaleString()}
                      </span>
                      <Muted>across {row.subBatchCount} block(s)</Muted>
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
