"use client";

import { Controller } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";

import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { InputGroup } from "@/shared/ui/input-group";
import { Loader } from "@/shared/ui/loader";
import { H3, Muted } from "@/shared/ui/typography";
import { todayLocal } from "@/shared/lib/dates";

import { useRecordDelivery } from "../model/useRecordDelivery";
import { PrintableLabels } from "./PrintableLabels";

export function RecordDeliveryForm() {
  const {
    form,
    bags,
    onSubmit,
    isSubmitting,
    supplierOptions,
    manufacturerOptions,
    componentOptions,
    isLoadingOptions,
    recorded,
    dismissRecorded,
  } = useRecordDelivery();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = form;

  if (isLoadingOptions) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="size-7" />
      </div>
    );
  }

  return (
    <>
      {recorded ? (
        <PrintableLabels delivery={recorded} onDismiss={dismissRecorded} />
      ) : null}

      <form
        onSubmit={handleSubmit(onSubmit, (invalid) => {
          if (process.env.NODE_ENV !== "production") {
            console.warn("validation failed:", invalid);
          }
        })}
        className="flex flex-col gap-6"
        noValidate
      >
        {errors.root?.message ? (
          <Alert variant="destructive">
            <AlertDescription>{errors.root.message}</AlertDescription>
          </Alert>
        ) : null}

        <Card>
          <H3>The delivery</H3>
          <div className="grid gap-4 sm:grid-cols-2">
            {/* A select exchanges a value, not a DOM event, so it needs a
                Controller — register() would submit undefined. */}
            <Controller
              control={control}
              name="supplierId"
              render={({ field, fieldState }) => (
                <InputGroup
                  label="Supplier"
                  type="select"
                  required
                  placeholder="Who you bought from"
                  options={supplierOptions}
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                  error={fieldState.error?.message}
                />
              )}
            />

            <InputGroup
              label="Their reference"
              placeholder="DN-48213"
              helpText="The supplier's delivery note or invoice number."
              error={errors.reference?.message}
              {...register("reference")}
            />

            <Controller
              control={control}
              name="departureDate"
              render={({ field, fieldState }) => (
                <InputGroup
                  label="Departure date"
                  type="date"
                  max={todayLocal()}
                  helpText="When it left the supplier. Optional."
                  value={field.value ?? ""}
                  onValueChange={field.onChange}
                  name={field.name}
                  error={fieldState.error?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="arrivalDate"
              render={({ field, fieldState }) => (
                <InputGroup
                  label="Arrival date"
                  type="date"
                  required
                  max={todayLocal()}
                  helpText="Defaults to today."
                  value={field.value ?? ""}
                  onValueChange={field.onChange}
                  name={field.name}
                  error={fieldState.error?.message}
                />
              )}
            />

            <InputGroup
              label="Note"
              type="textarea"
              className="sm:col-span-2"
              error={errors.note?.message}
              {...register("note")}
            />
          </div>
        </Card>

        <Card>
          <div className="flex flex-col gap-1">
            <H3>Bags in this delivery</H3>
            <Muted>
              One row per physical bag, carton or box. The same component may
              appear more than once — two bags of the same part from different
              manufacturers are separate bags.
            </Muted>
          </div>

          {errors.batches?.message ? (
            <Alert variant="destructive">
              <AlertDescription>{errors.batches.message}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-4">
            {bags.fields.map((bagField, index) => (
              <div
                key={bagField.id}
                className="grid gap-3 rounded-md border border-card-line p-3 sm:grid-cols-[1fr_1fr_auto_auto]"
              >
                <Controller
                  control={control}
                  name={`batches.${index}.componentId`}
                  render={({ field, fieldState }) => (
                    <InputGroup
                      label="Component"
                      type="select"
                      required
                      placeholder="Pick a component"
                      options={componentOptions}
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                      error={fieldState.error?.message}
                    />
                  )}
                />

                <Controller
                  control={control}
                  name={`batches.${index}.manufacturerId`}
                  render={({ field, fieldState }) => (
                    <InputGroup
                      label="Manufacturer"
                      type="select"
                      required
                      placeholder="Who made it"
                      options={manufacturerOptions}
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                      error={fieldState.error?.message}
                    />
                  )}
                />

                <InputGroup
                  label="Quantity"
                  type="number"
                  min={1}
                  required
                  error={errors.batches?.[index]?.qty?.message}
                  {...register(`batches.${index}.qty`, { valueAsNumber: true })}
                />

                <div className="flex items-end gap-2">
                  <InputGroup
                    label="Lot ref"
                    placeholder="DC2448"
                    error={errors.batches?.[index]?.lotRef?.message}
                    {...register(`batches.${index}.lotRef`)}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove bag ${index + 1}`}
                    disabled={bags.fields.length === 1}
                    onClick={() => bags.remove(index)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() =>
              bags.append({ componentId: "", manufacturerId: "", qty: 1 })
            }
          >
            <Plus />
            Add another bag
          </Button>
        </Card>

        <div className="flex items-center gap-3">
          <Button type="submit" isLoading={isSubmitting}>
            {isSubmitting ? "Recording…" : `Record delivery (${bags.fields.length} bag(s))`}
          </Button>
          <Muted>Each bag gets a printed CB- label on save.</Muted>
        </div>
      </form>
    </>
  );
}
