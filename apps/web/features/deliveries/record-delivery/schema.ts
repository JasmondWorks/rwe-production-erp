import { z } from "zod";

/**
 * The FORM's own schema, deliberately separate from the API's
 * createDeliveryBody.
 *
 * A date input exchanges a YYYY-MM-DD string; the API schema uses
 * z.coerce.date(), whose input type is `unknown` and fights React Hook Form.
 * Keeping strings here and mapping on submit is honest about what the form
 * holds, and the API still validates the coerced result server-side.
 */
const bagSchema = z.object({
  componentId: z.string().uuid("Pick a component"),
  manufacturerId: z.string().uuid("Pick a manufacturer"),
  qty: z.number().int().positive("Must be at least 1").max(1_000_000_000),
  lotRef: z.string().trim().max(80).optional(),
  note: z.string().trim().max(500).optional(),
});

export const recordDeliveryFormSchema = z
  .object({
    supplierId: z.string().uuid("Pick a supplier"),
    reference: z.string().trim().max(80).optional(),
    /** YYYY-MM-DD, local. Empty string means "not given". */
    departureDate: z.string().optional(),
    arrivalDate: z.string().min(1, "Arrival date is required"),
    note: z.string().trim().max(500).optional(),
    batches: z.array(bagSchema).min(1, "Add at least one bag"),
  })
  .refine(
    (v) =>
      !v.departureDate || !v.arrivalDate || v.departureDate <= v.arrivalDate,
    { path: ["departureDate"], message: "Departure cannot be after arrival" },
  );

export type RecordDeliveryFormValues = z.infer<typeof recordDeliveryFormSchema>;
