import type { ListParams, Money, PaginationMeta, PaymentMethod } from "@/types/api";

export interface Expense {
  id: string;
  category: { id: string; name: string };
  description: string;
  amount: Money;
  /** YYYY-MM-DD */
  expenseDate: string;
  paymentMethod: PaymentMethod;
  vendor: string | null;
  receiptUrl: string | null;
  createdBy: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  isActive: boolean;
  expenseCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseQueryParams extends ListParams {
  categoryId?: string;
  paymentMethod?: PaymentMethod;
  from?: string;
  to?: string;
}

export interface ExpenseListResult {
  items: Expense[];
  meta: PaginationMeta;
  totalAmount: Money;
}

export interface ExpensePayload {
  categoryId: string;
  description: string;
  amount: Money;
  expenseDate: string;
  paymentMethod: PaymentMethod;
  vendor?: string | null;
  receiptUrl?: string | null;
}

export interface ExpenseCategoryPayload {
  name: string;
  isActive?: boolean;
}
