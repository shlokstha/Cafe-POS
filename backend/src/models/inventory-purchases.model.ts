import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { toMoneyString } from "../lib/money.js";
import {
  assetUrl,
  optionalText,
  paymentMethodSchema,
  listQuerySchema,
  updateSchema,
} from "../lib/validation.js";

export const createInventoryPurchaseSchema = z.object({
  itemName: z.string().trim().min(1).max(120),
  quantity: z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,3})?$/)
    .refine((purchaseQuantity) => !/^0+(\.0+)?$/.test(purchaseQuantity), "Quantity must be positive"),
  // Legacy clients may still send a unit; the simplified form only needs quantity.
  unit: z.string().trim().max(30).optional(),
  unitCost: z
    .string()
    .trim()
    .regex(/^\d{1,10}(\.\d{1,2})?$/),
  purchaseDate: z.iso.date(),
  paymentMethod: paymentMethodSchema,
  vendor: optionalText(120),
  notes: optionalText(1000),
  receiptUrl: assetUrl,
});
export type CreateInventoryPurchaseInput = z.infer<typeof createInventoryPurchaseSchema>;
export const updateInventoryPurchaseSchema = updateSchema(createInventoryPurchaseSchema);
export type UpdateInventoryPurchaseInput = z.infer<typeof updateInventoryPurchaseSchema>;

export const inventoryPurchaseListQuerySchema = listQuerySchema(
  ["purchaseDate", "totalCost", "createdAt", "itemName"],
  "purchaseDate",
  "desc",
)
  .extend({
    paymentMethod: paymentMethodSchema.optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((purchaseQuery) => !purchaseQuery.from || !purchaseQuery.to || purchaseQuery.from <= purchaseQuery.to, {
    path: ["to"],
    message: "End date must be on or after start date",
  });
export type InventoryPurchaseListQuery = z.infer<typeof inventoryPurchaseListQuerySchema>;

export const inventoryPurchaseInclude = {
  createdBy: { select: { id: true, name: true } },
} as const;
type InventoryPurchaseRow = Prisma.InventoryPurchaseGetPayload<{
  include: typeof inventoryPurchaseInclude;
}>;
export const toPurchaseDate = (day: string) => new Date(`${day}T00:00:00.000Z`);

export function toInventoryPurchaseDto(purchase: InventoryPurchaseRow) {
  return {
    id: purchase.id,
    itemName: purchase.itemName,
    quantity: purchase.quantity.toString(),
    unit: purchase.unit,
    unitCost: toMoneyString(purchase.unitCost),
    totalCost: toMoneyString(purchase.totalCost),
    purchaseDate: purchase.purchaseDate.toISOString().slice(0, 10),
    paymentMethod: purchase.paymentMethod,
    vendor: purchase.vendor,
    notes: purchase.notes,
    receiptUrl: purchase.receiptUrl,
    createdBy: purchase.createdBy,
    createdAt: purchase.createdAt,
    updatedAt: purchase.updatedAt,
  };
}
