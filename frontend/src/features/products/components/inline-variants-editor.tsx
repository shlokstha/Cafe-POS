import { Plus, Trash2 } from "lucide-react";
import {
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";
import { MoneyInput } from "@/components/forms";
import { Button, Input } from "@/components/ui";
import type { ProductFormValues } from "../schemas/product-schema";

interface InlineVariantsEditorProps {
  control: Control<ProductFormValues>;
  register: UseFormRegister<ProductFormValues>;
  setValue: UseFormSetValue<ProductFormValues>;
  errors: FieldErrors<ProductFormValues>;
  defaultIndex: number;
  symbol: string;
}

/** Variants entered while creating a product; sent with the create request. */
export function InlineVariantsEditor({
  control,
  register,
  setValue,
  errors,
  defaultIndex,
  symbol,
}: InlineVariantsEditorProps) {
  const { fields, append, remove: removeVariantField } = useFieldArray({ control, name: "variants" });

  const removeVariantAtIndex = (index: number) => {
    removeVariantField(index);
    if (defaultIndex === index) setValue("defaultVariantIndex", 0);
    else if (defaultIndex > index) setValue("defaultVariantIndex", defaultIndex - 1);
  };

  return (
    <div className="space-y-3">
      {fields.length > 0 && (
        <div role="table" aria-label="Variants" className="space-y-2">
          <div
            role="row"
            className="grid grid-cols-[1fr_9rem_4.5rem_2.5rem] gap-2 text-xs font-medium text-stone-500 uppercase"
          >
            <span role="columnheader">Name</span>
            <span role="columnheader">Price</span>
            <span role="columnheader">Default</span>
            <span role="columnheader" className="sr-only">
              Remove
            </span>
          </div>
          {fields.map((field, index) => (
            <div
              role="row"
              key={field.id}
              className="grid grid-cols-[1fr_9rem_4.5rem_2.5rem] items-start gap-2"
            >
              <div role="cell">
                <Input
                  aria-label={`Variant ${index + 1} name`}
                  placeholder="e.g. Medium"
                  aria-invalid={errors.variants?.[index]?.name ? true : undefined}
                  {...register(`variants.${index}.name`)}
                />
                {errors.variants?.[index]?.name && (
                  <p className="mt-1 text-xs text-red-600">{errors.variants[index].name.message}</p>
                )}
              </div>
              <div role="cell">
                <MoneyInput
                  aria-label={`Variant ${index + 1} price`}
                  prefix={symbol}
                  aria-invalid={errors.variants?.[index]?.price ? true : undefined}
                  {...register(`variants.${index}.price`)}
                />
                {errors.variants?.[index]?.price && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.variants[index].price.message}
                  </p>
                )}
              </div>
              <div role="cell" className="flex h-10 items-center justify-center">
                <input
                  type="radio"
                  name="defaultVariant"
                  aria-label={`Make variant ${index + 1} the default`}
                  className="accent-brand-600 size-4"
                  checked={defaultIndex === index}
                  onChange={() => setValue("defaultVariantIndex", index)}
                />
              </div>
              <div role="cell">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove variant ${index + 1}`}
                  className="text-red-600"
                  onClick={() => removeVariantAtIndex(index)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Button variant="outline" size="sm" onClick={() => append({ name: "", price: "" })}>
        <Plus className="size-4" />
        Add variant
      </Button>
      {(errors.variants?.message || errors.variants?.root?.message) && (
        <p className="text-sm text-red-600">
          {errors.variants.message ?? errors.variants.root?.message}
        </p>
      )}
    </div>
  );
}
