import { applyServerErrors } from "@/components/forms";
import { Button, Dialog } from "@/components/ui";
import { useCreateVariant, useUpdateVariant } from "../hooks/use-variants";
import type { Variant } from "../types/variant.types";
import { VariantForm } from "./variant-form";

interface VariantDialogProps {
  open: boolean;
  variant: Variant | null;
  /** Fixes the product for new variants (product editor). */
  productId?: string;
  onClose: () => void;
}

export function VariantDialog({ open: isVariantDialogOpen, variant, productId, onClose }: VariantDialogProps) {
  const createVariantMutation = useCreateVariant();
  const updateVariantMutation = useUpdateVariant();
  const isSavingVariant = createVariantMutation.isPending || updateVariantMutation.isPending;

  return (
    <Dialog
      open={isVariantDialogOpen}
      onClose={onClose}
      title={variant ? "Edit variant" : "New variant"}
      dismissible={!isSavingVariant}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSavingVariant}>
            Cancel
          </Button>
          <Button type="submit" form="variant-form" loading={isSavingVariant}>
            {variant ? "Save changes" : "Add variant"}
          </Button>
        </>
      }
    >
      <VariantForm
        key={variant?.id ?? `new-${productId ?? ""}`}
        id="variant-form"
        variant={variant}
        productId={productId}
        onSubmit={(values, form) => {
          const options = {
            onSuccess: onClose,
            onError: (err: unknown) => {
              if (!applyServerErrors(err, form.setError))
                form.setError("root", { message: (err as Error).message });
            },
          };
          if (variant) {
            const { productId: _productId, ...body } = values;
            updateVariantMutation.mutate({ id: variant.id, body }, options);
          } else {
            createVariantMutation.mutate(values, options);
          }
        }}
      />
    </Dialog>
  );
}
