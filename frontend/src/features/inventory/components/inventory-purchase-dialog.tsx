import { applyServerErrors } from "@/components/forms";
import { Button, Dialog } from "@/components/ui";
import {
  useCreateInventoryPurchase,
  useUpdateInventoryPurchase,
} from "../hooks/use-inventory-purchases";
import type { InventoryPurchase } from "../types/inventory-purchase.types";
import { InventoryPurchaseForm } from "./inventory-purchase-form";

export function InventoryPurchaseDialog({
  open: isInventoryPurchaseDialogOpen,
  purchase,
  onClose,
}: {
  open: boolean;
  purchase: InventoryPurchase | null;
  onClose: () => void;
}) {
  const createInventoryPurchaseMutation = useCreateInventoryPurchase();
  const updateInventoryPurchaseMutation = useUpdateInventoryPurchase();
  const isSavingInventoryPurchase = createInventoryPurchaseMutation.isPending || updateInventoryPurchaseMutation.isPending;

  return (
    <Dialog
      open={isInventoryPurchaseDialogOpen}
      onClose={onClose}
      title={purchase ? "Edit purchase" : "Record purchase"}
      size="lg"
      dismissible={!isSavingInventoryPurchase}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSavingInventoryPurchase}>
            Cancel
          </Button>
          <Button type="submit" form="inventory-purchase-form" loading={isSavingInventoryPurchase}>
            {purchase ? "Save changes" : "Record purchase"}
          </Button>
        </>
      }
    >
      <InventoryPurchaseForm
        key={purchase?.id ?? `new-${isInventoryPurchaseDialogOpen}`}
        id="inventory-purchase-form"
        purchase={purchase}
        pending={isSavingInventoryPurchase}
        onSubmit={(values, form) => {
          const body = { ...values, vendor: values.vendor || null, notes: values.notes || null };
          const options = {
            onSuccess: onClose,
            onError: (err: unknown) => {
              if (!applyServerErrors(err, form.setError))
                form.setError("root", { message: (err as Error).message });
            },
          };
          if (purchase) updateInventoryPurchaseMutation.mutate({ id: purchase.id, body }, options);
          else createInventoryPurchaseMutation.mutate(body, options);
        }}
      />
    </Dialog>
  );
}
