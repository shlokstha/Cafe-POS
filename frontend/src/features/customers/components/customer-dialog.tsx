import { applyServerErrors } from "@/components/forms";
import { Button, Dialog } from "@/components/ui";
import { useCreateCustomer, useUpdateCustomer } from "../hooks/use-customers";
import type { Customer } from "../types/customer.types";
import { CustomerForm } from "./customer-form";

interface CustomerDialogProps {
  open: boolean;
  customer: Customer | null;
  onClose: () => void;
  onSaved?: (c: Customer) => void;
  defaultValues?: Partial<{ name: string; phone: string; address: string }>;
}

export function CustomerDialog({
  open,
  customer,
  onClose,
  onSaved,
  defaultValues,
}: CustomerDialogProps) {
  const create = useCreateCustomer();
  const update = useUpdateCustomer();
  const pending = create.isPending || update.isPending;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={customer ? "Edit customer" : "New customer"}
      dismissible={!pending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="customer-form" loading={pending}>
            {customer ? "Save changes" : "Add customer"}
          </Button>
        </>
      }
    >
      <CustomerForm
        key={customer?.id ?? `new-${open}`}
        id="customer-form"
        customer={customer}
        defaultValues={defaultValues}
        onSubmit={(values, form) => {
          const body = {
            name: values.name,
            phone: values.phone || null,
            email: values.email || null,
            address: values.address || null,
            notes: values.notes || null,
          };
          const options = {
            onSuccess: (c: Customer) => {
              onSaved?.(c);
              onClose();
            },
            onError: (err: unknown) => {
              if (!applyServerErrors(err, form.setError))
                form.setError("root", { message: (err as Error).message });
            },
          };
          if (customer) update.mutate({ id: customer.id, body }, options);
          else create.mutate(body, options);
        }}
      />
    </Dialog>
  );
}
