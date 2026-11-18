import { z } from "zod";
import { moneyString } from "@/lib/schema";

export const expenseSchema = z.object({
  categoryId: z.string().min(1, "Choose a category"),
  description: z.string().trim().min(2, "Description is required").max(300),
  amount: moneyString("Amount").refine((inputValue) => Number(inputValue) > 0, "Must be greater than zero"),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
  paymentMethod: z.enum(["CASH", "CARD", "QR", "WALLET", "OTHER"]),
  vendor: z.string().trim().max(120),
  receiptUrl: z.string().nullable(),
});
export type ExpenseFormValues = z.infer<typeof expenseSchema>;

export const expenseCategorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
});
export type ExpenseCategoryFormValues = z.infer<typeof expenseCategorySchema>;
