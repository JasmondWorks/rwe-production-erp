"use client";

import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { componentHooks } from "@/entities/component";
import {
  useCreateDelivery,
  type CreateDeliveryValues,
  type DeliveryDetail,
} from "@/entities/delivery";
import { manufacturerHooks } from "@/entities/manufacturer";
import { supplierHooks } from "@/entities/supplier";
import { todayLocal } from "@/shared/lib/dates";
import { toast } from "@/shared/ui/toast";

import {
  recordDeliveryFormSchema,
  type RecordDeliveryFormValues,
} from "../schema";

/**
 * One delivery, one row per physical bag.
 *
 * Several bags of the SAME component is normal — two bags of 100nF from
 * different manufacturers must stay distinct — so rows are never deduplicated
 * and the component picker does not disable an already-chosen option.
 */
export function useRecordDelivery() {
  // Held here rather than in the query cache: the generated CB- codes are
  // shown once for printing and are not a cacheable resource.
  const [recorded, setRecorded] = useState<DeliveryDetail | null>(null);

  const { createDelivery, isCreating } = useCreateDelivery();

  // Pickers only ever offer active master data.
  const suppliers = supplierHooks.useGetAll({ isActive: "true", limit: 100 });
  const manufacturers = manufacturerHooks.useGetAll({ isActive: "true", limit: 200 });
  const components = componentHooks.useGetAll({ isActive: "true", limit: 500 });

  const emptyForm: RecordDeliveryFormValues = {
    supplierId: "",
    reference: "",
    departureDate: "",
    arrivalDate: todayLocal(),
    batches: [{ componentId: "", manufacturerId: "", qty: 1 }],
  };

  const form = useForm<RecordDeliveryFormValues>({
    resolver: zodResolver(recordDeliveryFormSchema),
    defaultValues: emptyForm,
  });

  const bags = useFieldArray({ control: form.control, name: "batches" });

  const onSubmit = async (values: RecordDeliveryFormValues) => {
    // Map the form's strings onto the API shape; the API re-validates.
    const payload = {
      supplierId: values.supplierId,
      reference: values.reference || undefined,
      departureDate: values.departureDate ? values.departureDate : undefined,
      arrivalDate: values.arrivalDate,
      note: values.note || undefined,
      batches: values.batches.map((bag) => ({
        componentId: bag.componentId,
        manufacturerId: bag.manufacturerId,
        qty: bag.qty,
        lotRef: bag.lotRef || undefined,
        note: bag.note || undefined,
      })),
    } as unknown as CreateDeliveryValues;

    try {
      const delivery = await createDelivery(payload);
      setRecorded(delivery);
      toast.success(`${delivery.code} recorded — ${delivery.batchCount} label(s) to print`);
      form.reset(emptyForm);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not record the delivery";
      form.setError("root", { message });
    }
  };

  return {
    form,
    bags,
    onSubmit,
    isSubmitting: isCreating,

    supplierOptions: suppliers.items.map((supplier) => ({
      value: supplier.id,
      label: supplier.name,
    })),
    manufacturerOptions: manufacturers.items.map((manufacturer) => ({
      value: manufacturer.id,
      label: manufacturer.name,
    })),
    componentOptions: components.items.map((component) => ({
      value: component.id,
      label: component.value
        ? `${component.sku} — ${component.name} ${component.value}`
        : `${component.sku} — ${component.name}`,
    })),
    isLoadingOptions:
      suppliers.isLoading || manufacturers.isLoading || components.isLoading,

    recorded,
    dismissRecorded: () => setRecorded(null),
  };
}
