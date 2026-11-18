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
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: expenseKeys.all });
    void queryClient.invalidateQueries({ queryKey: ["reports"] });
  };
}

export function useExpenses(expenseQueryParams: ExpenseQueryParams) {
  return useQuery({
    queryKey: expenseKeys.list(expenseQueryParams),
    queryFn: ({ signal }) => expenseApi.list(expenseQueryParams, signal),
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
  const invalidateExpensesQueries = useInvalidateExpenses();
  return useMutation({
    mutationFn: (body: ExpensePayload) => expenseApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Expense recorded");
      invalidateExpensesQueries();
    },
  });
}

export function useUpdateExpense() {
  const invalidateExpensesQueries = useInvalidateExpenses();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<ExpensePayload> }) =>
      expenseApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Expense updated");
      invalidateExpensesQueries();
    },
  });
}

export function useDeleteExpense() {
  const invalidateExpensesQueries = useInvalidateExpenses();
  return useMutation({
    mutationFn: expenseApi.remove,
    onSuccess: () => {
      toast.success("Expense deleted");
      invalidateExpensesQueries();
    },
  });
}

export function useCreateExpenseCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ExpenseCategoryPayload) => expenseApi.createCategory(body),
    meta: { skipErrorToast: true },
    onSuccess: (expenseCategory) => {
      toast.success(`Category "${expenseCategory.name}" added`);
      void queryClient.invalidateQueries({ queryKey: expenseKeys.categories() });
    },
  });
}

export function useUpdateExpenseCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<ExpenseCategoryPayload> }) =>
      expenseApi.updateCategory(id, body),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: expenseKeys.all }),
  });
}
