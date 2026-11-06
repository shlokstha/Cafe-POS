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

export function VariantDialog({ open, variant, productId, onClose }: VariantDialogProps) {
  const create = useCreateVariant();
  const update = useUpdateVariant();
  const pending = create.isPending || update.isPending;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={variant ? "Edit variant" : "New variant"}
      dismissible={!pending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="variant-form" loading={pending}>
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
            const { productId: _p, ...body } = values;
            update.mutate({ id: variant.id, body }, options);
          } else {
            create.mutate(values, options);
          }
        }}
      />
    </Dialog>
  );
}
