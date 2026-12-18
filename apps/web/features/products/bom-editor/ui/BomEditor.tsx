"use client";

import { useState } from "react";
import { Save } from "lucide-react";

import { usePutBom, type ProductDetail } from "@/entities/product";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { toast } from "@/shared/ui/toast";
import { H3, Muted } from "@/shared/ui/typography";

import { BomLinesEditor, type BomLine } from "./BomLinesEditor";

/**
 * The BOM editor for an EXISTING product. PUT replaces the whole list in one
 * request, so the editor holds a draft and saves it entire — there is no
 * per-line endpoint to drift out of sync with.
 *
 * Existing production runs are unaffected: each carries its own BOM snapshot.
 */
export function BomEditor({ product }: { product: ProductDetail }) {
  const { putBom, isSaving } = usePutBom();

  // Seeded from the product; the saved BOM is the source of truth, this is a
  // draft until saved.
  const [draft, setDraft] = useState<BomLine[]>(
    product.bom.map((line) => ({
      componentId: line.componentId,
      qtyPerUnit: line.qtyPerUnit,
    })),
  );
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    setError(null);
    const incomplete = draft.some((line) => !line.componentId || line.qtyPerUnit < 1);
    if (incomplete) {
      setError("Every line needs a component and a quantity of at least 1.");
      return;
    }

    try {
      await putBom({ id: product.id, items: draft });
      toast.success(
        draft.length === 0 ? "BOM cleared" : `BOM saved — ${draft.length} line(s)`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the BOM");
    }
  };

  return (
    <Card>
      <div className="flex flex-col gap-1">
        <H3>Bill of materials</H3>
        <Muted>
          What one unit needs. Saving replaces the whole list; runs already in
          flight keep their own snapshot.
        </Muted>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <BomLinesEditor
        caption={`BOM for ${product.sku}`}
        draft={draft}
        setDraft={setDraft}
        footer={
          <div className="flex items-center gap-3 border-t border-card-line pt-4">
            <Button onClick={() => void onSave()} isLoading={isSaving}>
              <Save />
              {isSaving ? "Saving…" : "Save BOM"}
            </Button>
            <Muted>
              {draft.length} line(s).
              {product.buildableUnits !== null
                ? ` Saved BOM covers ${product.buildableUnits} units from total stock.`
                : ""}
            </Muted>
          </div>
        }
      />
    </Card>
  );
}
