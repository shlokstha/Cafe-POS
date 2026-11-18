import { z } from "zod";
import { intField, moneyString } from "@/lib/schema";

const orderTypeSchema = z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY"]);

/** `isNew` enables the inline variants editor rules used only on create. */
export function productSchema(isNew: boolean) {
  return z
    .object({
      name: z.string().trim().min(1, "Product name is required").max(120),
      description: z.string().trim().max(1000).optional(),
      sku: z.string().trim().max(40).optional(),
      categoryId: z.string().min(1, "Choose a category"),
      basePrice: moneyString("Base price"),
      pricingMode: z.enum(["BASE_PRICE", "VARIANT_REQUIRED"]),
      isTaxable: z.boolean(),
      availableOrderTypes: z.array(orderTypeSchema).min(1, "Select at least one order type"),
      isAvailable: z.boolean(),
      isActive: z.boolean(),
      displayOrder: intField(0, "Display order"),
      imageUrl: z.string().nullable(),
      addonGroupIds: z.array(z.string()),
      variants: z.array(
        z.object({
          name: z.string().trim().min(1, "Name is required").max(80),
          price: moneyString("Price"),
        }),
      ),
      defaultVariantIndex: z.number(),
    })
    .superRefine((formValues, ctx) => {
      if (isNew && formValues.pricingMode === "VARIANT_REQUIRED" && formValues.variants.length === 0) {
        ctx.addIssue({ code: "custom", path: ["variants"], message: "Add at least one variant" });
      }
      const variantNames = formValues.variants.map((variantValues) => variantValues.name.trim().toLowerCase());
      if (new Set(variantNames).size !== variantNames.length) {
        ctx.addIssue({
          code: "custom",
          path: ["variants"],
          message: "Variant names must be unique",
        });
      }
    });
}
export type ProductFormValues = z.infer<ReturnType<typeof productSchema>>;
