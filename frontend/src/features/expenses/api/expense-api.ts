import { apiClient } from "@/lib/api-client";
import { cleanParams, deleteData, getData, patchData, postData } from "@/lib/http";
import type { ApiResponse, PaginationMeta } from "@/types/api";
import type {
  Expense,
  ExpenseCategory,
  ExpenseCategoryPayload,
  ExpenseListResult,
  ExpensePayload,
  ExpenseQueryParams,
} from "../types/expense.types";

export const expenseKeys = {
  all: ["expenses"] as const,
  lists: () => [...expenseKeys.all, "list"] as const,
  list: (expenseQueryParams: ExpenseQueryParams) => [...expenseKeys.lists(), expenseQueryParams] as const,
  categories: () => [...expenseKeys.all, "categories"] as const,
};

export const expenseApi = {
  async list(expenseQueryParams: ExpenseQueryParams, signal?: AbortSignal): Promise<ExpenseListResult> {
    const expensesResponse = await apiClient.get<
      ApiResponse<Expense[]> & { meta: PaginationMeta; totalAmount: string }
    >("/expenses", {
      params: cleanParams(expenseQueryParams),
      signal,
    });
    return { items: expensesResponse.data.data, meta: expensesResponse.data.meta, totalAmount: expensesResponse.data.totalAmount };
  },
  create: (body: ExpensePayload) => postData<Expense>("/expenses", body),
  update: (id: string, body: Partial<ExpensePayload>) =>
    patchData<Expense>(`/expenses/${id}`, body),
  remove: (id: string) => deleteData<null>(`/expenses/${id}`),
  categories: () => getData<ExpenseCategory[]>("/expenses/categories"),
  createCategory: (body: ExpenseCategoryPayload) =>
    postData<ExpenseCategory>("/expenses/categories", body),
  updateCategory: (id: string, body: Partial<ExpenseCategoryPayload>) =>
    patchData<ExpenseCategory>(`/expenses/categories/${id}`, body),
};
