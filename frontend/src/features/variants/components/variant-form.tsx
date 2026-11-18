import { Controller, useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, MoneyInput } from "@/components/forms";
import { Input, Select, Switch } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useVariantProductOptions } from "../hooks/use-variants";
import { variantSchema, type VariantFormValues } from "../schemas/variant-schema";
import type { Variant } from "../types/variant.types";

interface VariantFormProps {
  id: string;
  variant?: Variant | null;
  /** Locks the product (used inside the product editor). */
  productId?: string;
  onSubmit: (values: VariantFormValues, form: UseFormReturn<VariantFormValues>) => void;
}

export function VariantForm({ id, variant, productId, onSubmit }: VariantFormProps) {
  const { symbol } = useFormatters();
  const lockedProduct = Boolean(variant || productId);
  const variantProductOptionsQuery = useVariantProductOptions();
  const form = useForm<VariantFormValues>({
    resolver: zodResolver(variantSchema),
    defaultValues: {
      productId: variant?.productId ?? productId ?? "",
      name: variant?.name ?? "",
      price: variant?.price ?? "",
      isDefault: variant?.isDefault ?? false,
      isActive: variant?.isActive ?? true,
      displayOrder: variant?.displayOrder ?? 0,
    },
  });
  const { errors } = form.formState;

  return (
    <form
      id={id}
      onSubmit={form.handleSubmit((variantFormValues) => onSubmit(variantFormValues, form))}
      className="space-y-4"
      noValidate
    >
      {errors.root && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.root.message}
        </p>
      )}
      {!lockedProduct && (
        <FormField label="Product" error={errors.productId?.message} required>
          <Select {...form.register("productId")}>
            <option value="">Choose a product…</option>
            {variantProductOptionsQuery.data?.map((productOption) => (
              <option key={productOption.id} value={productOption.id}>
                {productOption.name}
                {productOption.pricingMode === "BASE_PRICE" ? " (uses base price)" : ""}
              </option>
            ))}
          </Select>
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Name"
          error={errors.name?.message}
          hint="e.g. Small, Large, Iced"
          required
        >
          <Input autoFocus {...form.register("name")} />
        </FormField>
        <FormField label="Price" error={errors.price?.message} required>
          <MoneyInput prefix={symbol} {...form.register("price")} />
        </FormField>
      </div>
      <FormField label="Display order" error={errors.displayOrder?.message}>
        <Input type="number" min={0} {...form.register("displayOrder", { valueAsNumber: true })} />
      </FormField>
      <div className="space-y-3">
        <Controller
          control={form.control}
          name="isDefault"
          render={({ field }) => (
            <Switch
              id="variant-default"
              checked={field.value}
              onCheckedChange={field.onChange}
              label="Default variant"
              description="Pre-selected on the POS"
            />
          )}
        />
        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <Switch
              id="variant-active"
              checked={field.value}
              onCheckedChange={field.onChange}
              label="Active"
              description="Offered on the POS"
            />
          )}
        />
      </div>
    </form>
  );
}
