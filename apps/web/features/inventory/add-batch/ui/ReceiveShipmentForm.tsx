"use client";

import { useRef, useState } from "react";
import { PackageCheck, Pencil, Plus, Trash2 } from "lucide-react";

import { componentHooks } from "@/entities/component";
import { useReceiveShipment, type ReceivedShipment } from "@/entities/component-batch";
import { manufacturerHooks } from "@/entities/manufacturer";
import { supplierHooks } from "@/entities/supplier";
import { formatPlacement } from "@/shared/lib/placement";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { InputGroup } from "@/shared/ui/input-group";
import { Table, type TableColumn } from "@/shared/ui/Table";
import { H3, Muted } from "@/shared/ui/typography";

import { emptyDraft, totalQty, type BatchDraft } from "../model/batchDraft";
import { partyLabel, toPartyRef } from "../model/partyRef";
import { ComponentBatchModal } from "./ComponentBatchModal";
import { PartyField } from "./PartyField";
import { ShipmentLabels } from "./ShipmentLabels";

/** YYYY-MM-DD in LOCAL time — toISOString() shifts the day in +offsets. */
const today = () => new Date().toLocaleDateString("en-CA");

const blankToUndefined = (text: string) => text.trim() || undefined;

/**
 * Receiving one shipment: who it came from and when, then each component in
 * it, appended one at a time through a modal. Nothing is saved until the whole
 * shipment is, so a mistake is an edit here rather than a stock adjustment.
 */
export function ReceiveShipmentForm() {
  const { receive, isReceiving } = useReceiveShipment();

  const components = componentHooks.useGetAll({ isActive: "true", limit: 500, sort: "sku" });
  const manufacturers = manufacturerHooks.useGetAll({ isActive: "true", limit: 500 });
  const suppliers = supplierHooks.useGetAll({ isActive: "true", limit: 500 });

  const manufacturerOptions = manufacturers.items.map((row) => ({
    value: row.id,
    label: row.name,
  }));
  const supplierOptions = suppliers.items.map((row) => ({ value: row.id, label: row.name }));

  const [supplier, setSupplier] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [arrivalDate, setArrivalDate] = useState(today);
  const [note, setNote] = useState("");
  const [drafts, setDrafts] = useState<BatchDraft[]>([]);

  const nextKey = useRef(1);
  const [open, setOpen] = useState<BatchDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<ReceivedShipment | null>(null);

  const openNew = () => {
    setOpen(emptyDraft(nextKey.current));
    nextKey.current += 1;
  };

  const saveDraft = (draft: BatchDraft) => {
    setDrafts((current) =>
      current.some((row) => row.key === draft.key)
        ? current.map((row) => (row.key === draft.key ? draft : row))
        : [...current, draft],
    );
    setOpen(null);
    setError(null);
  };

  const onSubmit = async () => {
    setError(null);

    const supplierRef = toPartyRef(supplier, supplierOptions);
    if (!supplierRef) return setError("Say which supplier the shipment came from.");
    if (drafts.length === 0) return setError("Add at least one component batch.");
    if (departureDate && arrivalDate && departureDate > arrivalDate) {
      return setError("It cannot have left after it arrived.");
    }

    try {
      const shipment = await receive({
        supplier: supplierRef,
        departureDate: departureDate ? new Date(departureDate) : undefined,
        arrivalDate: arrivalDate ? new Date(arrivalDate) : undefined,
        note: blankToUndefined(note),
        batches: drafts.map((draft) => ({
          componentId: draft.componentId,
          // Checked when the draft was added, so it always resolves.
          manufacturer: toPartyRef(draft.manufacturer, manufacturerOptions)!,
          lotRef: blankToUndefined(draft.lotRef),
          bags: draft.bags.map(Number),
          rack: blankToUndefined(draft.rack),
          location: blankToUndefined(draft.location),
          bin: blankToUndefined(draft.bin),
          note: blankToUndefined(draft.note),
        })),
      });

      setSaved(shipment);
      setDrafts([]);
      setSupplier("");
      setDepartureDate("");
      setNote("");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not add that shipment to inventory",
      );
    }
  };

  const componentOf = (draft: BatchDraft) =>
    components.items.find((row) => row.id === draft.componentId);

  const columns: readonly TableColumn<BatchDraft>[] = [
    {
      key: "component",
      header: "Component",
      primary: true,
      cell: (draft) => {
        const component = componentOf(draft);
        return (
          <span className="flex flex-col">
            <span className="font-mono text-caption text-text-2">{component?.sku}</span>
            <span>
              {component?.name}
              {component?.value ? ` ${component.value}` : ""}
            </span>
          </span>
        );
      },
    },
    {
      key: "manufacturer",
      header: "Manufacturer",
      cell: (draft) => partyLabel(draft.manufacturer, manufacturerOptions),
    },
    {
      key: "lotRef",
      header: "Lot",
      cell: (draft) => draft.lotRef || <span className="text-text-3">—</span>,
    },
    {
      key: "placement",
      header: "Store location",
      cell: (draft) => formatPlacement(draft) ?? <span className="text-text-3">—</span>,
    },
    {
      key: "bags",
      header: "Bags",
      numeric: true,
      cell: (draft) => draft.bags.length,
    },
    {
      key: "qty",
      header: "Quantity",
      numeric: true,
      cell: (draft) => totalQty(draft.bags).toLocaleString(),
    },
    {
      key: "actions",
      header: "",
      mobileLabel: "Actions",
      cell: (draft) => (
        <span className="flex justify-end">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Edit component batch"
            onClick={() => setOpen(draft)}
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Remove component batch"
            onClick={() =>
              setDrafts((current) => current.filter((row) => row.key !== draft.key))
            }
          >
            <Trash2 />
          </Button>
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <H3>Shipment</H3>
        <div className="grid gap-4 sm:grid-cols-2">
          <PartyField
            label="Supplier"
            placeholder="Who sold it to us"
            options={supplierOptions}
            value={supplier}
            onValueChange={setSupplier}
          />
          <InputGroup
            label="Arrived"
            type="date"
            required
            value={arrivalDate}
            onValueChange={setArrivalDate}
          />
          <InputGroup
            label="Left the supplier"
            type="date"
            value={departureDate}
            onValueChange={setDepartureDate}
            helpText="Optional."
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

      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1">
            <H3>Component batches</H3>
            <Muted>Add each component that arrived in this shipment.</Muted>
          </div>
          <Button variant="outline" size="sm" onClick={openNew}>
            <Plus />
            Add a component batch
          </Button>
        </div>

        <Table
          caption="Component batches in this shipment"
          columns={columns}
          rows={drafts}
          rowKey={(draft) => String(draft.key)}
          emptyTitle="Nothing added yet"
          emptyDescription="Add the first component batch to this shipment."
        />
      </Card>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div>
        <Button
          onClick={() => void onSubmit()}
          isLoading={isReceiving}
          disabled={isReceiving || drafts.length === 0}
        >
          <PackageCheck />
          {isReceiving ? "Adding…" : "Add to inventory"}
        </Button>
      </div>

      {open ? (
        <ComponentBatchModal
          key={open.key}
          draft={open}
          isEditing={drafts.some((row) => row.key === open.key)}
          components={components.items}
          isLoadingComponents={components.isLoading}
          componentsError={components.error}
          manufacturerOptions={manufacturerOptions}
          onSave={saveDraft}
          onClose={() => setOpen(null)}
        />
      ) : null}

      {saved ? <ShipmentLabels shipment={saved} onDismiss={() => setSaved(null)} /> : null}
    </div>
  );
}
