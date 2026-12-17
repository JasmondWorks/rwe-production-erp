"use client";

import { useQueryState } from "nuqs";
import { Boxes, FolderTree, PackageSearch } from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { PageHeader } from "@/shared/ui/page-header";
import {
  BatchesPanel,
  CategoriesPanel,
  ComponentsPanel,
} from "@/widgets/inventory";

const TABS = ["batches", "components", "categories"] as const;
type Tab = (typeof TABS)[number];

/**
 * Inventory — the catalogue and the shelf, in one place.
 *
 * "Batches" leads because it is the physical thing: a code on a label that
 * production will select and a recall will trace. "Components" is what this
 * site actually handles.
 *
 * There is no Catalogue tab. Components are composed from their category's
 * axes rather than picked from a list of pre-made parts, so every row here is
 * one somebody chose — there is no second population to separate it from.
 *
 * The active tab lives in the URL so a link restores it and Back works
 * (jasmond-state: page, filters and tabs belong to the URL).
 */
export default function Inventory() {
  const [tab, setTab] = useQueryState("tab", { defaultValue: "batches" });
  const active: Tab = TABS.includes(tab as Tab) ? (tab as Tab) : "batches";

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Inventory"
        description="Components are tracked in batches, not units — each batch carries its own printed code for the rest of its life."
      />

      <Tabs
        value={active}
        onValueChange={(next) => void setTab(next === "batches" ? null : next)}
      >
        <TabsList>
          <TabsTrigger value="batches">
            <PackageSearch className="size-4" aria-hidden />
            Batches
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
        <TabsContent value="batches">
          {active === "batches" ? <BatchesPanel /> : null}
        </TabsContent>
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
