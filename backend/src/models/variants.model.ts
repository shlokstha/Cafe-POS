import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { toMoneyString } from "../lib/money.js";
import { listQuerySchema, moneySchema, queryBoolean, updateSchema } from "../lib/validation.js";

export const variantListQuerySchema = listQuerySchema(
  ["name", "price", "displayOrder", "createdAt"],
  "displayOrder",
).extend({
  productId: z.uuid().optional(),
  isActive: queryBoolean.optional(),
});
export type VariantListQuery = z.infer<typeof variantListQuerySchema>;

export const createVariantSchema = z.object({
  productId: z.uuid("Choose a product"),
  name: z.string().trim().min(1, "Variant name is required").max(80),
  price: moneySchema,
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).max(1000).default(0),
});
export type CreateVariantInput = z.infer<typeof createVariantSchema>;

export const updateVariantSchema = updateSchema(createVariantSchema.omit({ productId: true }));
export type UpdateVariantInput = z.infer<typeof updateVariantSchema>;

// ─── DTO ─────────────────────────────────────────────────────────────────────

export const variantInclude = { product: { select: { id: true, name: true } } } as const;

export type VariantRow = Prisma.ProductVariantGetPayload<{
  include: { product: { select: { id: true; name: true } } };
}>;

export function toVariantDto(v: VariantRow) {
  return {
    id: v.id,
    productId: v.productId,
    product: v.product,
    name: v.name,
    price: toMoneyString(v.price),
    isDefault: v.isDefault,
    isActive: v.isActive,
    displayOrder: v.displayOrder,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}
