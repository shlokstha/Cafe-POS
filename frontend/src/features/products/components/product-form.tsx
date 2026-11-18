import { Controller, useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUpload } from "@/components/common/image-upload";
import { FormField, MoneyInput } from "@/components/forms";
import {
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  Input,
  Select,
  Switch,
  Textarea,
} from "@/components/ui";
import { useCategoryOptions } from "@/features/categories";
import { useFormatters } from "@/features/settings";
import { ORDER_TYPE_LABEL } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { OrderType } from "@/types/api";
import { productSchema, type ProductFormValues } from "../schemas/product-schema";
import type { PricingMode, ProductDetail } from "../types/product.types";
import { AddonGroupPicker } from "./addon-group-picker";
import { InlineVariantsEditor } from "./inline-variants-editor";

const ORDER_TYPES: OrderType[] = ["DINE_IN", "TAKEAWAY", "DELIVERY"];

const PRICING_OPTIONS: { value: PricingMode; title: string; description: string }[] = [
  {
    value: "BASE_PRICE",
    title: "Fixed base price",
    description: "Sold at the base price. Variants are never used for this product.",
  },
  {
    value: "VARIANT_REQUIRED",
    title: "Requires a variant (e.g. sizes)",
    description:
      "Staff must pick a variant; the variant's price is charged instead of the base price.",
  },
];

interface ProductFormProps {
  id: string;
  product?: ProductDetail | null;
  onSubmit: (values: ProductFormValues, form: UseFormReturn<ProductFormValues>) => void;
}

export function ProductForm({ id, product, onSubmit }: ProductFormProps) {
  const isNew = !product;
  const { symbol } = useFormatters();
  const categoryOptionsQuery = useCategoryOptions();
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema(isNew)),
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      sku: product?.sku ?? "",
      categoryId: product?.categoryId ?? "",
      basePrice: product?.basePrice ?? "",
      pricingMode: product?.pricingMode ?? "BASE_PRICE",
      isTaxable: product?.isTaxable ?? true,
      availableOrderTypes: product?.availableOrderTypes ?? ORDER_TYPES,
      isAvailable: product?.isAvailable ?? true,
      isActive: product?.isActive ?? true,
      displayOrder: product?.displayOrder ?? 0,
      imageUrl: product?.imageUrl ?? null,
      addonGroupIds: product?.addonGroups.map((attachedAddonGroup) => attachedAddonGroup.addonGroupId) ?? [],
      variants: [],
      defaultVariantIndex: 0,
    },
  });
  const { errors } = form.formState;
  const pricingMode = form.watch("pricingMode");
  const defaultVariantIndex = form.watch("defaultVariantIndex");

  return (
    <form
      id={id}
      onSubmit={form.handleSubmit((formValues) => onSubmit(formValues, form))}
      className="grid gap-6 lg:grid-cols-3"
      noValidate
    >
      <div className="space-y-6 lg:col-span-2">
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <Card>
          <CardHeader title="Details" />
          <CardBody className="space-y-4">
            <FormField label="Name" error={errors.name?.message} required>
              <Input autoFocus={isNew} {...form.register("name")} />
            </FormField>
            <FormField label="Description" error={errors.description?.message}>
              <Textarea {...form.register("description")} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField
                label="Category"
                error={errors.categoryId?.message}
                className="sm:col-span-2"
                required
              >
                <Select {...form.register("categoryId")}>
                  <option value="">
                    {categoryOptionsQuery.isLoading ? "Loading…" : "Choose a category…"}
                  </option>
                  {categoryOptionsQuery.data?.map((categoryOption) => (
                    <option key={categoryOption.id} value={categoryOption.id}>
                      {categoryOption.name}
                      {!categoryOption.isActive ? " (inactive)" : ""}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="SKU" error={errors.sku?.message} hint="Optional">
                <Input {...form.register("sku")} />
              </FormField>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Pricing" />
          <CardBody className="space-y-4">
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-stone-700">Pricing mode</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {PRICING_OPTIONS.map((pricingModeOption) => (
                  <label
                    key={pricingModeOption.value}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-lg border p-3",
                      pricingMode === pricingModeOption.value
                        ? "border-brand-600 bg-brand-50/50 ring-brand-600 ring-1"
                        : "border-stone-200 hover:bg-stone-50",
                    )}
                  >
                    <input
                      type="radio"
                      value={pricingModeOption.value}
                      className="accent-brand-600 mt-1 size-4"
                      {...form.register("pricingMode")}
                    />
                    <span>
                      <span className="block text-sm font-medium text-stone-900">{pricingModeOption.title}</span>
                      <span className="block text-sm text-stone-500">{pricingModeOption.description}</span>
                    </span>
                  </label>
                ))}
              </div>
              {errors.pricingMode && (
                <p className="mt-1 text-sm text-red-600">{errors.pricingMode.message}</p>
              )}
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Base price"
                error={errors.basePrice?.message}
                hint={
                  pricingMode === "VARIANT_REQUIRED"
                    ? "Not charged while a variant is required"
                    : "Charged per unit before add-ons"
                }
                required
              >
                <MoneyInput prefix={symbol} {...form.register("basePrice")} />
              </FormField>
              <div className="pt-7">
                <Controller
                  control={form.control}
                  name="isTaxable"
                  render={({ field }) => (
                    <Switch
                      id="product-taxable"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      label="Taxable"
                      description="Include in the tax base"
                    />
                  )}
                />
              </div>
            </div>
            {isNew && pricingMode === "VARIANT_REQUIRED" && (
              <div className="space-y-2 border-t border-stone-100 pt-4">
                <p className="text-sm font-medium text-stone-700">Variants</p>
                <InlineVariantsEditor
                  control={form.control}
                  register={form.register}
                  setValue={form.setValue}
                  errors={errors}
                  defaultIndex={defaultVariantIndex}
                  symbol={symbol}
                />
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Add-on groups"
            description="Extras offered when this product is added on the POS, in this order."
          />
          <CardBody>
            <Controller
              control={form.control}
              name="addonGroupIds"
              render={({ field }) => (
                <AddonGroupPicker
                  value={field.value}
                  onChange={field.onChange}
                  attached={product?.addonGroups}
                />
              )}
            />
          </CardBody>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Image" />
          <CardBody>
            <Controller
              control={form.control}
              name="imageUrl"
              render={({ field }) => <ImageUpload value={field.value} onChange={field.onChange} />}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Availability" />
          <CardBody className="space-y-4">
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="product-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  label="Active"
                  description="Part of the current menu"
                />
              )}
            />
            <Controller
              control={form.control}
              name="isAvailable"
              render={({ field }) => (
                <Switch
                  id="product-available"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  label="In stock"
                  description="Turn off when sold out today"
                />
              )}
            />
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-stone-700">Order types</legend>
              <Controller
                control={form.control}
                name="availableOrderTypes"
                render={({ field }) => (
                  <div className="space-y-2">
                    {ORDER_TYPES.map((orderType) => (
                      <Checkbox
                        key={orderType}
                        label={ORDER_TYPE_LABEL[orderType]}
                        checked={field.value.includes(orderType)}
                        onChange={(event) =>
                          field.onChange(
                            event.target.checked
                              ? ORDER_TYPES.filter((selectedOrderType) => selectedOrderType === orderType || field.value.includes(selectedOrderType))
                              : field.value.filter((selectedOrderType) => selectedOrderType !== orderType),
                          )
                        }
                      />
                    ))}
                  </div>
                )}
              />
              {errors.availableOrderTypes && (
                <p className="text-sm text-red-600">{errors.availableOrderTypes.message}</p>
              )}
            </fieldset>
            <FormField
              label="Display order"
              error={errors.displayOrder?.message}
              hint="Lower numbers appear first"
            >
              <Input
                type="number"
                min={0}
                {...form.register("displayOrder", { valueAsNumber: true })}
              />
            </FormField>
          </CardBody>
        </Card>
      </div>
    </form>
  );
}
