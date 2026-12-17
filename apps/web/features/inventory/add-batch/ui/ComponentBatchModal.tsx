"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { AddComponentModal } from "@/features/inventory/add-component";

import type { Component } from "@/entities/component";
import { PlacementFields } from "@/entities/storage";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { InputGroup } from "@/shared/ui/input-group";
import type { InputOption } from "@/shared/ui/input";
import Modal from "@/shared/ui/modal";
import { H3, Muted } from "@/shared/ui/typography";

import { bagQty, draftProblem, MAX_BAGS, totalQty, type BatchDraft } from "../model/batchDraft";
import { PartyField } from "./PartyField";

/**
 * One component in the shipment: who made it, and the bags it came in.
 *
 * Mounted only while open, so each open starts from the draft it was given and
 * cancelling leaves the shipment untouched.
 */
export function ComponentBatchModal({
  draft: initial,
  isEditing,
  components,
  isLoadingComponents,
  componentsError,
  manufacturerOptions,
  onSave,
  onClose,
}: {
  draft: BatchDraft;
  isEditing: boolean;
  components: Component[];
  isLoadingComponents: boolean;
  componentsError: string | null;
  manufacturerOptions: InputOption[];
  onSave: (draft: BatchDraft) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  /**
   * Composing a part without leaving the shipment.
   *
   * This used to read "Add it on the Components tab first", which meant
   * abandoning a half-logged delivery and starting over — the operations
   * manager's actual objection. The compose form carries the distributor
   * lookup too, so an unfamiliar part is a search rather than a retype.
   */
  const [isAddingComponent, setIsAddingComponent] = useState(false);
  const [bagsToAdd, setBagsToAdd] = useState("1");
  const [error, setError] = useState<string | null>(null);

  const change = (patch: Partial<BatchDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  const component = components.find((row) => row.id === draft.componentId);
  const unit = component?.unit ?? "units";

  // Bags from one batch usually match, so a new one copies the last.
  const addBags = () => {
    const count = Math.min(bagQty(bagsToAdd) ?? 1, MAX_BAGS - draft.bags.length);
    const last = draft.bags.at(-1) ?? "";
    change({ bags: [...draft.bags, ...Array<string>(count).fill(last)] });
    setBagsToAdd("1");
  };

  const save = () => {
    const problem = draftProblem(
      draft,
      components.map((row) => row.id),
    );
    if (problem) setError(problem);
    else onSave(draft);
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={isEditing ? "Edit component batch" : "Add a component batch"}
      subtitle="One component, in as many bags as it came in."
      className="sm:max-w-[640px]"
      cancelText="Cancel"
      confirmText={isEditing ? "Save changes" : "Add to shipment"}
      onConfirm={save}
    >
      <div className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <InputGroup
            label="Component"
            type="combobox"
            required
            placeholder={isLoadingComponents ? "Loading…" : "Search by SKU or name"}
            options={components.map((row) => ({
              value: row.id,
              label: `${row.sku} — ${row.name}${row.value ? ` ${row.value}` : ""}`,
            }))}
            value={draft.componentId}
            onValueChange={(componentId) => change({ componentId })}
            error={componentsError ?? undefined}
            helpText="Pick the part that arrived."
          />

          {/* What was actually picked, in words rather than as a code. The
              combobox collapses to one line once chosen, and a batch logged
              against the wrong category is only found at the trace. */}
          {component ? (
            <dl className="flex flex-col gap-1.5 self-end rounded-md border border-card-line bg-card-fill px-3 py-2 text-caption">
              <div className="flex items-center gap-2">
                <dt className="text-text-3">Category</dt>
                <dd>
                  <Badge variant="accent">{component.category.name}</Badge>
                </dd>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-text-2">
                <dt className="sr-only">Details</dt>
                <dd>{component.packageType ?? "No package"}</dd>
                <dd>
                  {component.mountingType === "SMT"
                    ? "SMT"
                    : component.mountingType === "THROUGH_HOLE"
                      ? "Through hole"
                      : "Mounting not set"}
                </dd>
                <dd className="numeric">
                  {component.onHand.toLocaleString()} {unit} on hand
                </dd>
              </div>
            </dl>
          ) : null}
          {/* Sits beside the picker, not behind a tab: the moment someone
              discovers the part is missing is the moment they are holding it. */}
          <div className="flex items-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsAddingComponent(true)}
            >
              <Plus />
              Part not listed
            </Button>
          </div>

          <PartyField
            label="Manufacturer"
            placeholder="Who made it"
            options={manufacturerOptions}
            value={draft.manufacturer}
            onValueChange={(manufacturer) => change({ manufacturer })}
          />
          <InputGroup
            label="Lot / date code"
            placeholder="DC2448"
            value={draft.lotRef}
            onValueChange={(lotRef) => change({ lotRef })}
            helpText="Optional. The maker's code, printed on the bag."
            inputClassName="font-mono"
          />
        </div>

        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <H3>Bags</H3>
            <Muted className="numeric">
              {draft.bags.length} × bag = {totalQty(draft.bags).toLocaleString()} {unit}
            </Muted>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {draft.bags.map((bag, index) => (
              <div key={index} className="flex items-end gap-2">
                <InputGroup
                  label={`Quantity in bag ${index + 1}`}
                  type="number"
                  min={1}
                  required
                  value={bag}
                  onValueChange={(next) =>
                    change({ bags: draft.bags.map((qty, at) => (at === index ? next : qty)) })
                  }
                  className="flex-1"
                />
                {draft.bags.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove bag ${index + 1}`}
                    onClick={() =>
                      change({ bags: draft.bags.filter((_, at) => at !== index) })
                    }
                  >
                    <Trash2 />
                  </Button>
                ) : null}
              </div>
            ))}
          </div>

          <div className="flex items-end gap-2">
            <InputGroup
              label="Bags to add"
              type="number"
              min={1}
              value={bagsToAdd}
              onValueChange={setBagsToAdd}
              className="w-28"
            />
            <Button
              type="button"
              variant="outline"
              disabled={draft.bags.length >= MAX_BAGS}
              onClick={addBags}
            >
              <Plus />
              Add bags
            </Button>
          </div>
          <Muted>New bags copy the last quantity; change any that differ.</Muted>
        </section>

        <section className="flex flex-col gap-3">
          <H3>Location in the store</H3>
          <PlacementFields area="STORE" value={draft} onChange={change} />
        </section>

        <InputGroup
          label="Note"
          type="textarea"
          value={draft.note}
          onValueChange={(note) => change({ note })}
        />

        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      {isAddingComponent ? (
        <AddComponentModal
          onClose={() => setIsAddingComponent(false)}
          // Select it immediately: it was composed to be received right now.
          onCreated={(component) => change({ componentId: component.id })}
        />
      ) : null}
    </Modal>
  );
}
