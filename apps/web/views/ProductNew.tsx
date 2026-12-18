"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";

import {
  createProductSchema,
  useCreateProduct,
  useProductModels,
  usePutBom,
  type CreateProductValues,
} from "@/entities/product";
import { BomLinesEditor, type BomLine } from "@/features/products/bom-editor";
import { ROUTES } from "@/shared/config/routes";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { InputGroup } from "@/shared/ui/input-group";
import { PageHeader } from "@/shared/ui/page-header";
import { toast } from "@/shared/ui/toast";
import { cn } from "@/shared/lib/utils";
import { Muted } from "@/shared/ui/typography";

type Step = "details" | "bom";

function StepPill({
  number,
  label,
  active,
  done,
}: {
  number: number;
  label: string;
  active: boolean;
  done: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2", active ? "text-text-1" : "text-text-3")}>
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full text-caption font-medium",
          done
            ? "bg-accent text-primary-foreground"
            : active
              ? "border-2 border-accent-border text-text-1"
              : "border border-card-line",
        )}
      >
        {done ? <Check className="size-3.5" /> : number}
      </span>
      <span className="text-body-sm font-medium">{label}</span>
    </div>
  );
}

/**
 * Creating a product is one save, not two: the details and the BOM are
 * collected across two steps of one form, then submitted together on the
 * final step. Nothing is created until "Create product" — the first step's
 * "Continue" only validates and advances, so a half-filled product never
 * gets a SKU.
 */
export default function ProductNew() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("details");
  const [bomDraft, setBomDraft] = useState<BomLine[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { models } = useProductModels();
  const { createProduct, isCreating } = useCreateProduct();
  const { putBom, isSaving } = usePutBom();
  const isSubmitting = isCreating || isSaving;

  const form = useForm<CreateProductValues>({
    resolver: zodResolver(createProductSchema),
    defaultValues: { name: "" },
  });

  const goToBom = async () => {
    const valid = await form.trigger();
    if (valid) setStep("bom");
  };

  const onCreate = async () => {
    setSubmitError(null);
    const incomplete = bomDraft.some((line) => !line.componentId || line.qtyPerUnit < 1);
    if (incomplete) {
      setSubmitError("Every BOM line needs a component and a quantity of at least 1.");
      return;
    }

    try {
      const values = form.getValues();
      const product = await createProduct(values);
      if (bomDraft.length > 0) {
        await putBom({ id: product.id, items: bomDraft });
      }
      toast.success(`${product.sku} created`);
      router.push(`${ROUTES.PRODUCTS}/${product.id}`);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Could not create the product");
    }
  };

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        backHref={ROUTES.PRODUCTS}
        backLabel="All products"
        title="Add to catalogue"
        description="Product details, then its bill of materials — both are saved together at the end."
      />

      <div className="flex items-center gap-6">
        <StepPill number={1} label="Details" active={step === "details"} done={step === "bom"} />
        <div className="h-px w-8 bg-card-line" />
        <StepPill number={2} label="Bill of materials" active={step === "bom"} done={false} />
      </div>

      {submitError ? (
        <Alert variant="destructive">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      {step === "details" ? (
        <Card>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void goToBom();
            }}
            className="flex flex-col gap-4"
            noValidate
          >
            <InputGroup
              label="Name"
              required
              error={form.formState.errors.name?.message}
              {...form.register("name")}
            />
            <InputGroup
              label="Description"
              type="textarea"
              error={form.formState.errors.description?.message}
              {...form.register("description")}
            />
            <Controller
              control={form.control}
              name="model"
              render={({ field }) => (
                <InputGroup
                  label="Model"
                  type="combobox"
                  helpText="Products sharing a model are associated with each other — pick an existing one or type a new name."
                  placeholder="e.g. Sensor board v2"
                  options={models.map((model) => ({ value: model, label: model }))}
                  value={field.value ?? ""}
                  onValueChange={(next) => field.onChange(next === "" ? undefined : next)}
                  error={form.formState.errors.model?.message}
                />
              )}
            />
            <InputGroup
              label="PCB label text"
              type="textarea"
              helpText="What gets printed on the board's own label — silkscreen text, revision, whatever the assembler needs. Leave blank to print just the SKU and name."
              error={form.formState.errors.pcbLabelText?.message}
              {...form.register("pcbLabelText")}
            />

            <div className="flex justify-end border-t border-card-line pt-4">
              <Button type="submit">
                Continue to BOM
                <ArrowRight />
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Card>
          <BomLinesEditor
            caption="New product's BOM"
            draft={bomDraft}
            setDraft={setBomDraft}
            footer={
              <Muted>
                {bomDraft.length} line(s). A product can be created with no BOM and have one
                added later.
              </Muted>
            }
          />

          <div className="flex items-center justify-between border-t border-card-line pt-4">
            <Button type="button" variant="outline" onClick={() => setStep("details")}>
              <ArrowLeft />
              Back
            </Button>
            <Button onClick={() => void onCreate()} isLoading={isSubmitting}>
              {isSubmitting ? "Creating…" : "Create product"}
            </Button>
          </div>
        </Card>
      )}
    </section>
  );
}
