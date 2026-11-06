import { useEffect, useState } from "react";
import { Phone, UserPlus } from "lucide-react";

import { FormField, MoneyInput } from "@/components/forms";
import { Button, Dialog, Input, Spinner, Textarea } from "@/components/ui";
import { CustomerDialog, useCustomerSearch, type Customer } from "@/features/customers";
import { useFormatters } from "@/features/settings";
import type { OrderType } from "@/types/api";
import type { DraftCustomer } from "../../hooks/use-pos-state";

interface Props {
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
}: Props) {
  const { symbol, settings } = useFormatters();
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<DraftCustomer>({ id: null, name: "", phone: "", address: "" });
  const [fee, setFee] = useState("");
  const [creating, setCreating] = useState(false);
  const search = useCustomerSearch(q);
  const isDelivery = orderType === "DELIVERY";

  useEffect(() => {
    if (open) {
      setDraft(value ?? { id: null, name: "", phone: "", address: "" });
      setFee(deliveryFee ?? settings?.defaultDeliveryFee ?? "0.00");
      setQ("");
    }
  }, [open, value, deliveryFee, settings?.defaultDeliveryFee]);

  const pick = (c: Customer) =>
    setDraft({ id: c.id, name: c.name, phone: c.phone ?? "", address: c.address ?? draft.address });
  const deliveryInvalid =
    isDelivery && (!draft.address.trim() || (!draft.phone.trim() && !draft.id));
  const feeInvalid = isDelivery && !/^\d{1,10}(\.\d{1,2})?$/.test(fee);

  return (
    <>
      <Dialog
        open={open && !creating}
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
                deliveryInvalid || feeInvalid || (!isDelivery && !draft.name.trim() && !draft.id)
              }
              onClick={() => {
                onSave(
                  {
                    ...draft,
                    name: draft.name.trim(),
                    phone: draft.phone.trim(),
                    address: draft.address.trim(),
                  },
                  isDelivery ? fee : null,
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
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name or phone"
                autoFocus
              />
              <Button variant="outline" onClick={() => setCreating(true)}>
                <UserPlus className="size-4" />
                New
              </Button>
            </div>
            {q.trim().length >= 2 && (
              <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-stone-200">
                {search.isFetching && !search.data ? (
                  <div className="flex justify-center p-3">
                    <Spinner />
                  </div>
                ) : search.data?.length ? (
                  <ul className="divide-y divide-stone-100">
                    {search.data.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => pick(c)}
                          className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-stone-50"
                        >
                          <span className="font-medium">{c.name}</span>
                          {c.phone && (
                            <span className="flex items-center gap-1 text-stone-500">
                              <Phone className="size-3.5" />
                              {c.phone}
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
            <FormField label="Name" hint={draft.id ? "Linked to saved customer" : undefined}>
              <Input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </FormField>
            <FormField label="Phone" required={isDelivery && !draft.id}>
              <Input
                type="tel"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              />
            </FormField>
          </div>
          {isDelivery && (
            <>
              <FormField
                label="Delivery address"
                required
                error={draft.address.trim() ? undefined : "Address is required for delivery"}
              >
                <Textarea
                  rows={2}
                  value={draft.address}
                  onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                />
              </FormField>
              <FormField
                label="Delivery fee"
                error={feeInvalid ? "Enter a valid amount" : undefined}
              >
                <MoneyInput prefix={symbol} value={fee} onChange={(e) => setFee(e.target.value)} />
              </FormField>
            </>
          )}
        </div>
      </Dialog>
      <CustomerDialog
        open={creating}
        customer={null}
        defaultValues={{
          name: draft.name || (/\d/.test(q) ? "" : q),
          phone: draft.phone || (/\d/.test(q) ? q : ""),
          address: draft.address,
        }}
        onClose={() => setCreating(false)}
        onSaved={(c) => {
          pick(c);
          setCreating(false);
        }}
      />
    </>
  );
}
