import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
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
import { inventoryPurchaseColumns } from "../components/inventory-purchase-columns";
import { InventoryPurchaseDialog } from "../components/inventory-purchase-dialog";
import {
  useDeleteInventoryPurchase,
  useInventoryPurchases,
} from "../hooks/use-inventory-purchases";
import type { InventoryPurchase } from "../types/inventory-purchase.types";

type Filters = { from: string; to: string; paymentMethod?: PaymentMethod };

export default function InventoryPurchasesPage() {
  const { can } = useAuth();
  const canWrite = can("inventory:write");
  const { money, today } = useFormatters();
  const todayStr = today();
  const list = useListState<Filters>({
    sortBy: "purchaseDate",
    sortOrder: "desc",
    filters: { from: shiftDay(todayStr, -29), to: todayStr },
  });
  const query = useInventoryPurchases(list.params);
  const remove = useDeleteInventoryPurchase();
  const [editing, setEditing] = useState<InventoryPurchase | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<InventoryPurchase | null>(null);
  const columns = useMemo(
    () =>
      inventoryPurchaseColumns({
        money,
        canWrite,
        onEdit: (purchase) => {
          setEditing(purchase);
          setDialogOpen(true);
        },
        onDelete: setDeleting,
      }),
    [money, canWrite],
  );
  const totalsReady = query.data && !query.isPlaceholderData && !query.isError;

  return (
    <>
      <PageHeader
        title="Inventory Purchases"
        description="Record ingredient, cigarette and hookah purchases. Purchase history and costs only — no stock tracking."
        actions={
          canWrite && (
            <Button
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="size-4" />
              Record purchase
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <DateRangeFilter
          today={todayStr}
          value={{ from: list.filters.from, to: list.filters.to }}
          onChange={(range) => {
            list.setFilter("from", range.from);
            list.setFilter("to", range.to);
          }}
        />
        <div className="flex flex-wrap gap-3" aria-busy={query.isFetching}>
          <Card className="px-4 py-2">
            <p className="text-xs text-stone-500">Total for selection</p>
            <p className="text-lg font-semibold tabular-nums">
              {totalsReady ? money(query.data.totalCost) : "—"}
            </p>
            <p className="text-xs text-stone-500">All matching purchases, across all pages</p>
          </Card>
          <Card className="px-4 py-2">
            <p className="text-xs text-stone-500">All-time total cost</p>
            <p className="text-lg font-semibold tabular-nums">
              {totalsReady ? money(query.data.allTimeTotalCost) : "—"}
            </p>
            <p className="text-xs text-stone-500">All purchases, regardless of filters</p>
          </Card>
        </div>
      </div>
      <DataTable
        caption="Inventory purchases"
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
        getRowId={(purchase) => purchase.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              placeholder="Search item name or vendor"
            />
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
            title="No purchases in this period"
            description="Adjust the dates or filters, or record a purchase."
          />
        }
      />
      {canWrite && (
        <>
          <InventoryPurchaseDialog
            open={dialogOpen}
            purchase={editing}
            onClose={() => setDialogOpen(false)}
          />
          <ConfirmDialog
            open={Boolean(deleting)}
            title="Delete purchase?"
            description={
              <>
                “{deleting?.itemName}” ({deleting ? money(deleting.totalCost) : ""}) will be
                permanently removed. This cannot be undone.
              </>
            }
            confirmLabel="Delete"
            loading={remove.isPending}
            onClose={() => setDeleting(null)}
            onConfirm={() => {
              if (!deleting) return;
              remove.mutate(deleting.id, {
                onSuccess: () => {
                  setDeleting(null);
                  if (list.page > 1 && query.data?.items.length === 1) list.setPage(list.page - 1);
                },
              });
            }}
          />
        </>
      )}
    </>
  );
}
