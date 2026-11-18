import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { toMoneyString } from "../lib/money.js";
import {
  assetUrl,
  dateOnly,
  listQuerySchema,
  optionalText,
  positiveMoneySchema,
  updateSchema,
} from "../lib/validation.js";

export const expenseListQuerySchema = listQuerySchema(
  ["expenseDate", "amount", "createdAt"],
  "expenseDate",
  "desc",
).extend({
  categoryId: z.uuid().optional(),
  paymentMethod: z.enum(["CASH", "CARD", "QR", "WALLET", "OTHER"]).optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
});
export type ExpenseListQuery = z.infer<typeof expenseListQuerySchema>;

export const createExpenseSchema = z.object({
  categoryId: z.uuid("Choose a category"),
  description: z.string().trim().min(2, "Description is required").max(300),
  amount: positiveMoneySchema,
  expenseDate: dateOnly,
  paymentMethod: z.enum(["CASH", "CARD", "QR", "WALLET", "OTHER"]),
  vendor: optionalText(120),
  receiptUrl: assetUrl,
});
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export const updateExpenseSchema = updateSchema(createExpenseSchema);
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;

export const expenseCategorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  isActive: z.boolean().default(true),
});
export type ExpenseCategoryInput = z.infer<typeof expenseCategorySchema>;
export const updateExpenseCategorySchema = updateSchema(expenseCategorySchema);
export type UpdateExpenseCategoryInput = z.infer<typeof updateExpenseCategorySchema>;

// ─── DTO ─────────────────────────────────────────────────────────────────────

export const expenseInclude = {
  category: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
} as const;
type ExpenseRow = Prisma.ExpenseGetPayload<{ include: typeof expenseInclude }>;

/** Expense dates are calendar dates stored at UTC midnight. */
export const toExpenseDate = (day: string) => new Date(`${day}T00:00:00.000Z`);

export function toExpenseDto(expense: ExpenseRow) {
  return {
    id: expense.id,
    category: expense.category,
    description: expense.description,
    amount: toMoneyString(expense.amount),
    expenseDate: expense.expenseDate.toISOString().slice(0, 10),
    paymentMethod: expense.paymentMethod,
    vendor: expense.vendor,
    receiptUrl: expense.receiptUrl,
    createdBy: expense.createdBy,
    createdAt: expense.createdAt,
    updatedAt: expense.updatedAt,
  };
}
