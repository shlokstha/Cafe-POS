import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUpload } from "@/components/common/image-upload";
import { FormField, MoneyInput } from "@/components/forms";
import { Input, Select, Textarea } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { PAYMENT_METHOD_LABEL } from "@/lib/format";
import {
  inventoryPurchaseSchema,
  type InventoryPurchaseFormValues,
} from "../schemas/inventory-purchase-schema";
import type { InventoryPurchase } from "../types/inventory-purchase.types";
import { purchaseTotal } from "../utils/purchase-total";

interface InventoryPurchaseFormProps {
  id: string;
  purchase: InventoryPurchase | null;
  pending: boolean;
  onSubmit: (
    values: InventoryPurchaseFormValues,
    form: ReturnType<typeof useForm<InventoryPurchaseFormValues>>,
  ) => void;
}

export function InventoryPurchaseForm({
  id,
  purchase,
  pending: isSavingInventoryPurchase,
  onSubmit,
}: InventoryPurchaseFormProps) {
  const { symbol, today, money } = useFormatters();
  const form = useForm<InventoryPurchaseFormValues>({
    resolver: zodResolver(inventoryPurchaseSchema),
    defaultValues: {
      itemName: purchase?.itemName ?? "",
      quantity: purchase?.quantity ?? "",
      unitCost: purchase?.unitCost ?? "",
      purchaseDate: purchase?.purchaseDate ?? today(),
      paymentMethod: purchase?.paymentMethod ?? "CASH",
      vendor: purchase?.vendor ?? "",
      notes: purchase?.notes ?? "",
      receiptUrl: purchase?.receiptUrl ?? null,
    },
  });
  const [quantity, unitCost] = useWatch({ control: form.control, name: ["quantity", "unitCost"] });
  const total = purchaseTotal(quantity.trim(), unitCost.trim());
  const { errors } = form.formState;

  return (
    <form id={id} onSubmit={form.handleSubmit((values) => onSubmit(values, form))} noValidate>
      <fieldset disabled={isSavingInventoryPurchase} className="space-y-4">
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <FormField label="Item name" error={errors.itemName?.message} required>
          <Input
            {...form.register("itemName")}
            maxLength={120}
            placeholder="e.g. Milk, cigarettes or hookah supplies"
          />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Quantity"
            error={errors.quantity?.message}
            required
            hint="Enter an amount, e.g. 2.5 for food or 5 for cigarettes."
          >
            <Input inputMode="decimal" {...form.register("quantity")} placeholder="e.g. 2.5 or 5" />
          </FormField>
          <FormField label="Cost per quantity" error={errors.unitCost?.message} required>
            <MoneyInput prefix={symbol} {...form.register("unitCost")} />
          </FormField>
          <div className="rounded-lg bg-stone-50 px-3 py-2">
            <p className="text-sm font-medium text-stone-700">Total cost</p>
            <output className="block text-lg font-semibold tabular-nums" aria-live="polite">
              {total === null ? "—" : money(total)}
            </output>
            <p className="text-xs text-stone-500">
              Quantity × cost per quantity. Calculated by the server on save.
            </p>
          </div>
          <FormField label="Purchase date" error={errors.purchaseDate?.message} required>
            <Input type="date" {...form.register("purchaseDate")} />
          </FormField>
          <FormField label="Paid with" error={errors.paymentMethod?.message} required>
            <Select {...form.register("paymentMethod")}>
              {Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
        <FormField label="Vendor" error={errors.vendor?.message}>
          <Input {...form.register("vendor")} maxLength={120} />
        </FormField>
        <FormField label="Notes" error={errors.notes?.message}>
          <Textarea {...form.register("notes")} maxLength={1000} rows={3} />
        </FormField>
        <div className="space-y-1.5">
          <span className="text-sm font-medium text-stone-700">Receipt (image or PDF)</span>
          <Controller
            control={form.control}
            name="receiptUrl"
            render={({ field }) => (
              <ImageUpload
                kind="document"
                label="Attach receipt"
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          {errors.receiptUrl && (
            <p role="alert" className="text-sm text-red-600">
              {errors.receiptUrl.message}
            </p>
          )}
        </div>
      </fieldset>
    </form>
  );
}
