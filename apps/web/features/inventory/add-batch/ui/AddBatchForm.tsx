"use client";

import { useState } from "react";
import { Plus, Sparkles } from "lucide-react";

import { componentHooks } from "@/entities/component";
import {
  useAddComponentBatch,
  type ComponentBatch,
} from "@/entities/component-batch";
import { manufacturerHooks } from "@/entities/manufacturer";
import { supplierHooks } from "@/entities/supplier";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ErrorStateAlert } from "@/shared/ui/error-alert";
import { InputGroup } from "@/shared/ui/input-group";
import { H3, Muted } from "@/shared/ui/typography";
import { PICKER_LIMIT } from "@/shared/api/picker-limit";

import { usePartyField } from "../model/usePartyField";
import { BagLabel } from "./BagLabel";

/** YYYY-MM-DD in LOCAL time — toISOString() shifts the day in +offsets. */
const today = () => new Date().toLocaleDateString("en-CA");

/**
 * Logging ONE physical bag into inventory.
 *
 * Manufacturer and supplier are comboboxes rather than selects: intake happens
 * with a bag in hand, and a name missing from the list must not send the user
 * off to a master-data screen mid-count. Typing one creates it.
 */
export function AddBatchForm() {
  const { addBatch, isAdding } = useAddComponentBatch();

  const components = componentHooks.useGetAll({ limit: PICKER_LIMIT, sort: "sku" });
  const manufacturers = manufacturerHooks.useGetAll({ isActive: "true", limit: PICKER_LIMIT });
  const suppliers = supplierHooks.useGetAll({ isActive: "true", limit: PICKER_LIMIT });

  const manufacturerOptions = manufacturers.items.map((row) => ({
    value: row.id,
    label: row.name,
  }));
  const supplierOptions = suppliers.items.map((row) => ({
    value: row.id,
    label: row.name,
  }));

  const manufacturer = usePartyField(manufacturerOptions);
  const supplier = usePartyField(supplierOptions);

  const [componentId, setComponentId] = useState("");
  const [qty, setQty] = useState("");
  const [lotRef, setLotRef] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [arrivalDate, setArrivalDate] = useState(today);
  const [note, setNote] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<ComponentBatch | null>(null);

  const component = components.items.find((row) => row.id === componentId);
  const quantity = Number.parseInt(qty, 10);

  const reset = () => {
    // The component, manufacturer and supplier are deliberately KEPT: logging
    // several bags from one carton is the common case, and re-picking them
    // every time is the slow part.
    setQty("");
    setLotRef("");
    setNote("");
    setSaved(null);
  };

  const onSubmit = async () => {
    setError(null);

    if (!componentId) return setError("Pick which component is in the bag.");
    if (!Number.isFinite(quantity) || quantity < 1) {
      return setError("Quantity must be a whole number, 1 or more.");
    }
    if (departureDate && arrivalDate && departureDate > arrivalDate) {
      return setError("It cannot have left after it arrived.");
    }

    try {
      const bag = await addBatch({
        componentId,
        manufacturer: manufacturer.ref,
        supplier: supplier.ref,
        qty: quantity,
        lotRef: lotRef.trim() || undefined,
        departureDate: departureDate ? new Date(departureDate) : undefined,
        arrivalDate: arrivalDate ? new Date(arrivalDate) : undefined,
        note: note.trim() || undefined,
      });
      setSaved(bag);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not add that bag to inventory",
      );
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {/*
        A failed list used to render as an empty dropdown that then offered to
        "add" whatever was typed — which is how a 400 from an over-sized `limit`
        stayed invisible. Say so instead.
      */}
      {components.isError || manufacturers.isError || suppliers.isError ? (
        <ErrorStateAlert
          title="Could not load the pick lists"
          message={components.error ?? manufacturers.error ?? suppliers.error}
          onRetry={() => {
            void components.refetch();
            void manufacturers.refetch();
            void suppliers.refetch();
          }}
        />
      ) : null}

      <Card>
        <H3>What is in the bag</H3>
        <div className="grid gap-4 sm:grid-cols-2">
          <InputGroup
            label="Component"
            type="combobox"
            // Searchable, but NOT select-or-create: a component carries a SKU,
            // category, package and reorder level that intake cannot invent.
            // Manufacturer and supplier below are the fields that may be typed.
            allowCreate={false}
            required
            placeholder={components.isLoading ? "Loading…" : "Search by SKU or name"}
            options={components.items.map((row) => ({
              value: row.id,
              label: `${row.sku} — ${row.name}${row.value ? ` ${row.value}` : ""}`,
            }))}
            value={componentId}
            onValueChange={setComponentId}
            helpText="Components are master data — add one on the Components page first."
          />
          <InputGroup
            label="Quantity in this bag"
            type="number"
            min={1}
            required
            value={qty}
            onValueChange={setQty}
            helpText={
              component ? `Counted in ${component.unit}.` : "Whole units only."
            }
          />
        </div>
      </Card>

      <Card>
        <div className="flex flex-col gap-1">
          <H3>Where it came from</H3>
          <Muted>
            Pick from the list, or type a name that is not there yet — it gets
            created and the bag traces back to it like any other. Both are
            optional: an unknown maker must not stop you logging the bag.
          </Muted>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <InputGroup
              label="Manufacturer"
              type="combobox"
              placeholder="Who made it"
              options={manufacturerOptions}
              value={manufacturer.value}
              onValueChange={manufacturer.setValue}
              helpText="Optional — a brokered bag may carry no maker's mark."
            />
            {manufacturer.isNew ? (
              <Muted className="flex items-center gap-1 text-accent">
                <Sparkles className="size-3.5" aria-hidden />
                New manufacturer — will be created
              </Muted>
            ) : null}
          </div>

          <div className="flex flex-col gap-1">
            <InputGroup
              label="Supplier"
              type="combobox"
              placeholder="Who sold it to us"
              options={supplierOptions}
              value={supplier.value}
              onValueChange={supplier.setValue}
              helpText="Optional — leave blank for an opening balance or a sample."
            />
            {supplier.isNew ? (
              <Muted className="flex items-center gap-1 text-accent">
                <Sparkles className="size-3.5" aria-hidden />
                New supplier — will be created
              </Muted>
            ) : null}
          </div>

          <InputGroup
            label="Lot / date code"
            placeholder="e.g. DC2448"
            value={lotRef}
            onValueChange={setLotRef}
            helpText="The manufacturer's own code, printed on the bag."
            inputClassName="font-mono"
          />
          <div />

          <InputGroup
            label="Left the supplier"
            type="date"
            value={departureDate}
            onValueChange={setDepartureDate}
            helpText="Optional."
          />
          <InputGroup
            label="Arrived"
            type="date"
            required
            value={arrivalDate}
            onValueChange={setArrivalDate}
          />

          <InputGroup
            label="Note"
            type="textarea"
            className="sm:col-span-2"
            value={note}
            onValueChange={setNote}
          />
        </div>
      </Card>

      <div>
        <Button onClick={() => void onSubmit()} isLoading={isAdding} disabled={isAdding}>
          <Plus />
          {isAdding ? "Adding…" : "Add to inventory"}
        </Button>
      </div>

      {saved ? (
        <BagLabel bag={saved} onDismiss={() => setSaved(null)} onAddAnother={reset} />
      ) : null}
    </div>
  );
}
