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

type Filters = { from: string; to: string; categoryId?: string; paymentMethod?: PaymentMethod };

export default function ExpensesPage() {
  const { can } = useAuth();
  const canWrite = can("expenses:write");
  const { money, today } = useFormatters();
  const todayStr = today();
  const list = useListState<Filters>({
    sortBy: "expenseDate",
    sortOrder: "desc",
    filters: { from: shiftDay(todayStr, -29), to: todayStr },
  });
  const query = useExpenses(list.params);
  const categories = useExpenseCategories();
  const remove = useDeleteExpense();

  const [editing, setEditing] = useState<Expense | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const columns = useMemo(
    () =>
      expenseColumns({
        money,
        canWrite,
        onEdit: (e) => {
          setEditing(e);
          setDialogOpen(true);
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
                  setEditing(null);
                  setDialogOpen(true);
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
          value={{ from: list.filters.from, to: list.filters.to }}
          onChange={(r) => {
            list.setFilter("from", r.from);
            list.setFilter("to", r.to);
          }}
        />
        <Card className="px-4 py-2">
          <p className="text-xs text-stone-500">Total for selection</p>
          <p className="text-lg font-semibold tabular-nums">
            {query.data ? money(query.data.totalAmount) : "—"}
          </p>
        </Card>
      </div>
      <DataTable
        caption="Expenses"
        columns={columns}
        data={query.data?.items}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        sorting={list.sorting}
        onSortingChange={list.setSorting}
        page={list.page}
        onPageChange={list.setPage}
        limit={list.limit}
        onLimitChange={list.setLimit}
        getRowId={(e) => e.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              placeholder="Search description or vendor"
            />
            <Select
              aria-label="Category"
              className="w-44"
              value={list.filters.categoryId ?? ""}
              onChange={(e) => list.setFilter("categoryId", e.target.value || undefined)}
            >
              <option value="">All categories</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Payment method"
              className="w-40"
              value={list.filters.paymentMethod ?? ""}
              onChange={(e) =>
                list.setFilter(
                  "paymentMethod",
                  (e.target.value || undefined) as PaymentMethod | undefined,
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
      <ExpenseDialog open={dialogOpen} expense={editing} onClose={() => setDialogOpen(false)} />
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
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })
        }
      />
    </>
  );
}
