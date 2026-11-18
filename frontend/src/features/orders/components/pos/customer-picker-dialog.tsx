import { useEffect, useState } from "react";
import { Phone, UserPlus } from "lucide-react";

import { FormField, MoneyInput } from "@/components/forms";
import { Button, Dialog, Input, Spinner, Textarea } from "@/components/ui";
import { CustomerDialog, useCustomerSearch, type Customer } from "@/features/customers";
import { useFormatters } from "@/features/settings";
import type { OrderType } from "@/types/api";
import type { DraftCustomer } from "../../hooks/use-pos-state";

interface CustomerPickerDialogProps {
  open: boolean;
  orderType: OrderType;
  value: DraftCustomer | null;
  deliveryFee: string | null;
  onClose: () => void;
  onSave: (customer: DraftCustomer | null, deliveryFee: string | null) => void;
}

/** Customer lookup plus delivery contact details. Only what the order needs is collected. */
export function CustomerPickerDialog({
  open,
  orderType,
  value,
  deliveryFee,
  onClose,
  onSave,
}: CustomerPickerDialogProps) {
  const { symbol, settings } = useFormatters();
  const [searchTerm, setSearchTerm] = useState("");
  const [customerDraft, setCustomerDraft] = useState<DraftCustomer>({ id: null, name: "", phone: "", address: "" });
  const [deliveryFeeInput, setDeliveryFeeInput] = useState("");
  const [isCustomerDialogOpen, setIsCustomerDialogOpen] = useState(false);
  const customerSearchQuery = useCustomerSearch(searchTerm);
  const isDelivery = orderType === "DELIVERY";

  useEffect(() => {
    if (open) {
      setCustomerDraft(value ?? { id: null, name: "", phone: "", address: "" });
      setDeliveryFeeInput(deliveryFee ?? settings?.defaultDeliveryFee ?? "0.00");
      setSearchTerm("");
    }
  }, [open, value, deliveryFee, settings?.defaultDeliveryFee]);

  const selectCustomer = (customer: Customer) =>
    setCustomerDraft({ id: customer.id, name: customer.name, phone: customer.phone ?? "", address: customer.address ?? customerDraft.address });
  const isDeliveryContactInvalid =
    isDelivery && (!customerDraft.address.trim() || (!customerDraft.phone.trim() && !customerDraft.id));
  const isDeliveryFeeInvalid = isDelivery && !/^\d{1,10}(\.\d{1,2})?$/.test(deliveryFeeInput);

  return (
    <>
      <Dialog
        open={open && !isCustomerDialogOpen}
        onClose={onClose}
        title={isDelivery ? "Delivery details" : "Customer"}
        size="lg"
        footer={
          <>
            {value && (
              <Button
                variant="ghost"
                className="mr-auto text-red-600"
                onClick={() => {
                  onSave(null, null);
                  onClose();
                }}
              >
                Remove customer
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={
                isDeliveryContactInvalid || isDeliveryFeeInvalid || (!isDelivery && !customerDraft.name.trim() && !customerDraft.id)
              }
              onClick={() => {
                onSave(
                  {
                    ...customerDraft,
                    name: customerDraft.name.trim(),
                    phone: customerDraft.phone.trim(),
                    address: customerDraft.address.trim(),
                  },
                  isDelivery ? deliveryFeeInput : null,
                );
                onClose();
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <label
              htmlFor="customer-search"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              Find a customer
            </label>
            <div className="flex gap-2">
              <Input
                id="customer-search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Name or phone"
                autoFocus
              />
              <Button variant="outline" onClick={() => setIsCustomerDialogOpen(true)}>
                <UserPlus className="size-4" />
                New
              </Button>
            </div>
            {searchTerm.trim().length >= 2 && (
              <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-stone-200">
                {customerSearchQuery.isFetching && !customerSearchQuery.data ? (
                  <div className="flex justify-center p-3">
                    <Spinner />
                  </div>
                ) : customerSearchQuery.data?.length ? (
                  <ul className="divide-y divide-stone-100">
                    {customerSearchQuery.data.map((customer) => (
                      <li key={customer.id}>
                        <button
                          type="button"
                          onClick={() => selectCustomer(customer)}
                          className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-stone-50"
                        >
                          <span className="font-medium">{customer.name}</span>
                          {customer.phone && (
                            <span className="flex items-center gap-1 text-stone-500">
                              <Phone className="size-3.5" />
                              {customer.phone}
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="p-3 text-sm text-stone-500">
                    No match. You can enter the details below or create a customer.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" hint={customerDraft.id ? "Linked to saved customer" : undefined}>
              <Input
                value={customerDraft.name}
                onChange={(event) => setCustomerDraft({ ...customerDraft, name: event.target.value })}
              />
            </FormField>
            <FormField label="Phone" required={isDelivery && !customerDraft.id}>
              <Input
                type="tel"
                value={customerDraft.phone}
                onChange={(event) => setCustomerDraft({ ...customerDraft, phone: event.target.value })}
              />
            </FormField>
          </div>
          {isDelivery && (
            <>
              <FormField
                label="Delivery address"
                required
                error={customerDraft.address.trim() ? undefined : "Address is required for delivery"}
              >
                <Textarea
                  rows={2}
                  value={customerDraft.address}
                  onChange={(event) => setCustomerDraft({ ...customerDraft, address: event.target.value })}
                />
              </FormField>
              <FormField
                label="Delivery fee"
                error={isDeliveryFeeInvalid ? "Enter a valid amount" : undefined}
              >
                <MoneyInput prefix={symbol} value={deliveryFeeInput} onChange={(event) => setDeliveryFeeInput(event.target.value)} />
              </FormField>
            </>
          )}
        </div>
      </Dialog>
      <CustomerDialog
        open={isCustomerDialogOpen}
        customer={null}
        defaultValues={{
          name: customerDraft.name || (/\d/.test(searchTerm) ? "" : searchTerm),
          phone: customerDraft.phone || (/\d/.test(searchTerm) ? searchTerm : ""),
          address: customerDraft.address,
        }}
        onClose={() => setIsCustomerDialogOpen(false)}
        onSaved={(customer) => {
          selectCustomer(customer);
          setIsCustomerDialogOpen(false);
        }}
      />
    </>
  );
}
