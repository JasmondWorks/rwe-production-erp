"use client";

import { useQueryState } from "nuqs";
import { Boxes, FolderTree, PackageSearch } from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { H1, Muted } from "@/shared/ui/typography";
import { BagsPanel, CategoriesPanel, ComponentsPanel } from "@/widgets/inventory";

const TABS = ["bags", "components", "categories"] as const;
type Tab = (typeof TABS)[number];

/**
 * Inventory — the catalogue and the shelf, in one place.
 *
 * "Bags" leads because it is the physical thing: a code on a label that
 * production will select and a recall will trace. "Components" is the
 * catalogue behind it, which changes far less often.
 *
 * The active tab lives in the URL so a link restores it and Back works
 * (jasmond-state: page, filters and tabs belong to the URL).
 */
export default function Inventory() {
  const [tab, setTab] = useQueryState("tab", { defaultValue: "bags" });
  const active: Tab = TABS.includes(tab as Tab) ? (tab as Tab) : "bags";

  return (
    <section className="flex flex-col gap-6">
      <div>
        <H1 className="text-h3 md:text-h2">Inventory</H1>
        <Muted>
          Components are tracked in bags, not units — each bag carries its own
          printed code for the rest of its life.
        </Muted>
      </div>

      <Tabs
        value={active}
        onValueChange={(next) => void setTab(next === "bags" ? null : next)}
      >
        <TabsList>
          <TabsTrigger value="bags">
            <PackageSearch className="size-4" aria-hidden />
            Bags
          </TabsTrigger>
          <TabsTrigger value="components">
            <Boxes className="size-4" aria-hidden />
            Components
          </TabsTrigger>
          <TabsTrigger value="categories">
            <FolderTree className="size-4" aria-hidden />
            Categories
          </TabsTrigger>
        </TabsList>

        {/* Mounted only while selected: each panel owns queries and URL state,
            and two live copies of those would fight over the same params. */}
        <TabsContent value="bags">{active === "bags" ? <BagsPanel /> : null}</TabsContent>
        <TabsContent value="components">
          {active === "components" ? <ComponentsPanel /> : null}
        </TabsContent>
        <TabsContent value="categories">
          {active === "categories" ? <CategoriesPanel /> : null}
        </TabsContent>
      </Tabs>
    </section>
  );
}
