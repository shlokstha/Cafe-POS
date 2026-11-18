import { z } from "zod";
import { moneyString } from "@/lib/schema";
import { purchaseTotal } from "../utils/purchase-total";

export const inventoryPurchaseSchema = z
  .object({
    itemName: z.string().trim().min(1, "Item name is required").max(120),
    quantity: z
      .string()
      .trim()
      .regex(/^\d{1,9}(\.\d{1,3})?$/, "Enter a quantity with up to 9 digits and 3 decimals")
      .refine((inputValue) => Number(inputValue) > 0, "Quantity must be greater than zero"),
    unitCost: moneyString("Cost per quantity"),
    purchaseDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")
      .refine((inputValue) => {
        const date = new Date(`${inputValue}T00:00:00Z`);
        return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === inputValue;
      }, "Choose a valid date"),
    paymentMethod: z.enum(["CASH", "CARD", "QR", "WALLET", "OTHER"]),
    vendor: z.string().trim().max(120),
    notes: z.string().trim().max(1000),
    receiptUrl: z.string().nullable(),
  })
  .refine(
    (formValues) => {
      const total = purchaseTotal(formValues.quantity, formValues.unitCost);
      return total === null || total !== "0.00";
    },
    { path: ["unitCost"], message: "Total cost must be greater than zero after rounding" },
  );

export type InventoryPurchaseFormValues = z.infer<typeof inventoryPurchaseSchema>;
