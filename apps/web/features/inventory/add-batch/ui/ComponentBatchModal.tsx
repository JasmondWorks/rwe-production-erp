"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import type { Component } from "@/entities/component";
import { PlacementFields } from "@/entities/storage";
import { Alert, AlertDescription } from "@/shared/ui/alert";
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
            helpText="Not listed? Add it on the Components tab first."
          />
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
    </Modal>
  );
}
