import { applyServerErrors } from "@/components/forms";
import { Button, Dialog } from "@/components/ui";
import { useCreateCustomer, useUpdateCustomer } from "../hooks/use-customers";
import type { Customer } from "../types/customer.types";
import { CustomerForm } from "./customer-form";

interface CustomerDialogProps {
  open: boolean;
  customer: Customer | null;
  onClose: () => void;
  onSaved?: (customer: Customer) => void;
  defaultValues?: Partial<{ name: string; phone: string; address: string }>;
}

export function CustomerDialog({
  open: isCustomerDialogOpen,
  customer,
  onClose,
  onSaved,
  defaultValues,
}: CustomerDialogProps) {
  const createCustomerMutation = useCreateCustomer();
  const updateCustomerMutation = useUpdateCustomer();
  const isSavingCustomer = createCustomerMutation.isPending || updateCustomerMutation.isPending;

  return (
    <Dialog
      open={isCustomerDialogOpen}
      onClose={onClose}
      title={customer ? "Edit customer" : "New customer"}
      dismissible={!isSavingCustomer}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSavingCustomer}>
            Cancel
          </Button>
          <Button type="submit" form="customer-form" loading={isSavingCustomer}>
            {customer ? "Save changes" : "Add customer"}
          </Button>
        </>
      }
    >
      <CustomerForm
        key={customer?.id ?? `new-${isCustomerDialogOpen}`}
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
            onSuccess: (customer: Customer) => {
              onSaved?.(customer);
              onClose();
            },
            onError: (err: unknown) => {
              if (!applyServerErrors(err, form.setError))
                form.setError("root", { message: (err as Error).message });
            },
          };
          if (customer) updateCustomerMutation.mutate({ id: customer.id, body }, options);
          else createCustomerMutation.mutate(body, options);
        }}
      />
    </Dialog>
  );
}
