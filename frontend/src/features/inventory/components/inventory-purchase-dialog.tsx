import { applyServerErrors } from "@/components/forms";
import { Button, Dialog } from "@/components/ui";
import {
  useCreateInventoryPurchase,
  useUpdateInventoryPurchase,
} from "../hooks/use-inventory-purchases";
import type { InventoryPurchase } from "../types/inventory-purchase.types";
import { InventoryPurchaseForm } from "./inventory-purchase-form";

export function InventoryPurchaseDialog({
  open,
  purchase,
  onClose,
}: {
  open: boolean;
  purchase: InventoryPurchase | null;
  onClose: () => void;
}) {
  const create = useCreateInventoryPurchase();
  const update = useUpdateInventoryPurchase();
  const pending = create.isPending || update.isPending;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={purchase ? "Edit purchase" : "Record purchase"}
      size="lg"
      dismissible={!pending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="inventory-purchase-form" loading={pending}>
            {purchase ? "Save changes" : "Record purchase"}
          </Button>
        </>
      }
    >
      <InventoryPurchaseForm
        key={purchase?.id ?? `new-${open}`}
        id="inventory-purchase-form"
        purchase={purchase}
        pending={pending}
        onSubmit={(values, form) => {
          const body = { ...values, vendor: values.vendor || null, notes: values.notes || null };
          const options = {
            onSuccess: onClose,
            onError: (err: unknown) => {
              if (!applyServerErrors(err, form.setError))
                form.setError("root", { message: (err as Error).message });
            },
          };
          if (purchase) update.mutate({ id: purchase.id, body }, options);
          else create.mutate(body, options);
        }}
      />
    </Dialog>
  );
}
