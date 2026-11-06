import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { expenseApi, expenseKeys } from "../api/expense-api";
import type {
  ExpenseCategoryPayload,
  ExpensePayload,
  ExpenseQueryParams,
} from "../types/expense.types";

/** Expenses feed the dashboard and reports. */
function useInvalidateExpenses() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: expenseKeys.all });
    void qc.invalidateQueries({ queryKey: ["reports"] });
  };
}

export function useExpenses(params: ExpenseQueryParams) {
  return useQuery({
    queryKey: expenseKeys.list(params),
    queryFn: ({ signal }) => expenseApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useExpenseCategories() {
  return useQuery({
    queryKey: expenseKeys.categories(),
    queryFn: expenseApi.categories,
    staleTime: 5 * 60_000,
  });
}

export function useCreateExpense() {
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: (body: ExpensePayload) => expenseApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Expense recorded");
      invalidate();
    },
  });
}

export function useUpdateExpense() {
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<ExpensePayload> }) =>
      expenseApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Expense updated");
      invalidate();
    },
  });
}

export function useDeleteExpense() {
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: expenseApi.remove,
    onSuccess: () => {
      toast.success("Expense deleted");
      invalidate();
    },
  });
}

export function useCreateExpenseCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ExpenseCategoryPayload) => expenseApi.createCategory(body),
    meta: { skipErrorToast: true },
    onSuccess: (c) => {
      toast.success(`Category "${c.name}" added`);
      void qc.invalidateQueries({ queryKey: expenseKeys.categories() });
    },
  });
}

export function useUpdateExpenseCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<ExpenseCategoryPayload> }) =>
      expenseApi.updateCategory(id, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: expenseKeys.all }),
  });
}
