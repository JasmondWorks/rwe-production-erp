"use client";

import { useQueryState } from "nuqs";
import { Factory, Truck } from "lucide-react";

import { useAuth } from "@/shared/auth/AuthProvider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { H1, Muted } from "@/shared/ui/typography";
import { ManufacturersPanel, SuppliersPanel } from "@/widgets/sources";

const TABS = ["suppliers", "manufacturers"] as const;
type Tab = (typeof TABS)[number];

/**
 * Parts Sources — the two different answers to "where did this come from".
 *
 * A manufacturer MADE the part; a supplier SOLD it to you, and they are
 * frequently not the same company. Both hang off the bag, so they belong
 * together rather than as two unrelated nav entries.
 *
 * Either can also be created inline while logging a bag, so this screen is
 * where they get tidied up — not where intake has to start.
 */
export default function PartsSources() {
  const { role } = useAuth();
  /**
   * Production may read manufacturers but not suppliers, so the tab is hidden
   * rather than the whole screen being withheld. The API enforces this
   * independently — hiding a tab is a courtesy, not the boundary.
   */
  const canSeeSuppliers = role === "ADMIN" || role === "STORE";
  const fallback: Tab = canSeeSuppliers ? "suppliers" : "manufacturers";

  const [tab, setTab] = useQueryState("tab", { defaultValue: fallback });
  const requested: Tab = TABS.includes(tab as Tab) ? (tab as Tab) : fallback;
  const active: Tab = requested === "suppliers" && !canSeeSuppliers ? "manufacturers" : requested;

  return (
    <section className="flex flex-col gap-6">
      <div>
        <H1 className="text-h3 md:text-h2">Parts Sources</H1>
        <Muted>
          Who made a part, and who sold it to you — recorded on every bag so a
          finished unit traces back to both.
        </Muted>
      </div>

      <Tabs
        value={active}
        onValueChange={(next) => void setTab(next === fallback ? null : next)}
      >
        <TabsList>
          {canSeeSuppliers ? (
            <TabsTrigger value="suppliers">
              <Truck className="size-4" aria-hidden />
              Suppliers
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="manufacturers">
            <Factory className="size-4" aria-hidden />
            Manufacturers
          </TabsTrigger>
        </TabsList>

        {/* Mounted only while selected: each panel owns its own query and URL
            state, and two live copies would fight over the same params. */}
        <TabsContent value="suppliers">
          {active === "suppliers" && canSeeSuppliers ? <SuppliersPanel /> : null}
        </TabsContent>
        <TabsContent value="manufacturers">
          {active === "manufacturers" ? <ManufacturersPanel /> : null}
        </TabsContent>
      </Tabs>
    </section>
  );
}
