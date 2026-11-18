import { useMemo, useState } from "react";
import { Plus, Tags } from "lucide-react";
import { DateRangeFilter } from "@/components/common/date-range-filter";
import { PageHeader } from "@/components/common/page-header";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Card, Select } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { PAYMENT_METHOD_LABEL, shiftDay } from "@/lib/format";
import type { PaymentMethod } from "@/types/api";
import { ExpenseCategoriesDialog } from "../components/expense-categories-dialog";
import { expenseColumns } from "../components/expense-columns";
import { ExpenseDialog } from "../components/expense-dialog";
import { useDeleteExpense, useExpenseCategories, useExpenses } from "../hooks/use-expenses";
import type { Expense } from "../types/expense.types";

type ExpenseFilters = { from: string; to: string; categoryId?: string; paymentMethod?: PaymentMethod };

export default function ExpensesPage() {
  const { can } = useAuth();
  const canWrite = can("expenses:write");
  const { money, today } = useFormatters();
  const todayStr = today();
  const expenseListState = useListState<ExpenseFilters>({
    sortBy: "expenseDate",
    sortOrder: "desc",
    filters: { from: shiftDay(todayStr, -29), to: todayStr },
  });
  const expensesQuery = useExpenses(expenseListState.params);
  const expenseCategoriesQuery = useExpenseCategories();
  const deleteExpenseMutation = useDeleteExpense();

  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isExpenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const columns = useMemo(
    () =>
      expenseColumns({
        money,
        canWrite,
        onEdit: (expense) => {
          setEditingExpense(expense);
          setExpenseDialogOpen(true);
        },
        onDelete: setDeleting,
      }),
    [money, canWrite],
  );

  return (
    <>
      <PageHeader
        title="Expenses"
        description="Rent, utilities and other operating costs. Record ingredients, cigarettes and hookah purchases on the Inventory Purchases page."
        actions={
          canWrite && (
            <>
              <Button variant="outline" onClick={() => setCategoriesOpen(true)}>
                <Tags className="size-4" />
                Manage categories
              </Button>
              <Button
                onClick={() => {
                  setEditingExpense(null);
                  setExpenseDialogOpen(true);
                }}
              >
                <Plus className="size-4" />
                Record expense
              </Button>
            </>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <DateRangeFilter
          today={todayStr}
          value={{ from: expenseListState.filters.from, to: expenseListState.filters.to }}
          onChange={(dateRange) => {
            expenseListState.setFilter("from", dateRange.from);
            expenseListState.setFilter("to", dateRange.to);
          }}
        />
        <Card className="px-4 py-2">
          <p className="text-xs text-stone-500">Total for selection</p>
          <p className="text-lg font-semibold tabular-nums">
            {expensesQuery.data ? money(expensesQuery.data.totalAmount) : "—"}
          </p>
        </Card>
      </div>
      <DataTable
        caption="Expenses"
        columns={columns}
        data={expensesQuery.data?.items}
        meta={expensesQuery.data?.meta}
        isLoading={expensesQuery.isLoading}
        isFetching={expensesQuery.isFetching}
        error={expensesQuery.error}
        onRetry={() => void expensesQuery.refetch()}
        sorting={expenseListState.sorting}
        onSortingChange={expenseListState.setSorting}
        page={expenseListState.page}
        onPageChange={expenseListState.setPage}
        limit={expenseListState.limit}
        onLimitChange={expenseListState.setLimit}
        getRowId={(expense) => expense.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={expenseListState.search}
              onChange={expenseListState.setSearch}
              placeholder="Search description or vendor"
            />
            <Select
              aria-label="Category"
              className="w-44"
              value={expenseListState.filters.categoryId ?? ""}
              onChange={(event) => expenseListState.setFilter("categoryId", event.target.value || undefined)}
            >
              <option value="">All categories</option>
              {expenseCategoriesQuery.data?.map((expenseCategory) => (
                <option key={expenseCategory.id} value={expenseCategory.id}>
                  {expenseCategory.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Payment method"
              className="w-40"
              value={expenseListState.filters.paymentMethod ?? ""}
              onChange={(event) =>
                expenseListState.setFilter(
                  "paymentMethod",
                  (event.target.value || undefined) as PaymentMethod | undefined,
                )
              }
            >
              <option value="">All methods</option>
              {Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={
          <EmptyState
            title="No expenses in this period"
            description="Adjust the dates or filters."
          />
        }
      />
      <ExpenseDialog open={isExpenseDialogOpen} expense={editingExpense} onClose={() => setExpenseDialogOpen(false)} />
      <ExpenseCategoriesDialog open={categoriesOpen} onClose={() => setCategoriesOpen(false)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete expense?"
        description={
          <>
            “{deleting?.description}” ({deleting ? money(deleting.amount) : ""}) will be permanently
            removed. This is recorded in the audit log.
          </>
        }
        confirmLabel="Delete"
        loading={deleteExpenseMutation.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting && deleteExpenseMutation.mutate(deleting.id, { onSettled: () => setDeleting(null) })
        }
      />
    </>
  );
}
