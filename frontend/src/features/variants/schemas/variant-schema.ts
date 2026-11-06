import { z } from "zod";
import { intField, moneyString } from "@/lib/schema";

export const variantSchema = z.object({
  productId: z.string().min(1, "Choose a product"),
  name: z.string().trim().min(1, "Variant name is required").max(80),
  price: moneyString("Price"),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  displayOrder: intField(0, "Display order"),
});
export type VariantFormValues = z.infer<typeof variantSchema>;
