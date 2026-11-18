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

type InventoryPurchaseFilters = { from: string; to: string; paymentMethod?: PaymentMethod };

export default function InventoryPurchasesPage() {
  const { can } = useAuth();
  const canWrite = can("inventory:write");
  const { money, today } = useFormatters();
  const todayStr = today();
  const inventoryPurchaseListState = useListState<InventoryPurchaseFilters>({
    sortBy: "purchaseDate",
    sortOrder: "desc",
    filters: { from: shiftDay(todayStr, -29), to: todayStr },
  });
  const inventoryPurchasesQuery = useInventoryPurchases(inventoryPurchaseListState.params);
  const deleteInventoryPurchaseMutation = useDeleteInventoryPurchase();
  const [editingInventoryPurchase, setEditingInventoryPurchase] = useState<InventoryPurchase | null>(null);
  const [isInventoryPurchaseDialogOpen, setInventoryPurchaseDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<InventoryPurchase | null>(null);
  const columns = useMemo(
    () =>
      inventoryPurchaseColumns({
        money,
        canWrite,
        onEdit: (purchase) => {
          setEditingInventoryPurchase(purchase);
          setInventoryPurchaseDialogOpen(true);
        },
        onDelete: setDeleting,
      }),
    [money, canWrite],
  );
  const totalsReady = inventoryPurchasesQuery.data && !inventoryPurchasesQuery.isPlaceholderData && !inventoryPurchasesQuery.isError;

  return (
    <>
      <PageHeader
        title="Inventory Purchases"
        description="Record ingredient, cigarette and hookah purchases. Purchase history and costs only — no stock tracking."
        actions={
          canWrite && (
            <Button
              onClick={() => {
                setEditingInventoryPurchase(null);
                setInventoryPurchaseDialogOpen(true);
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
          value={{ from: inventoryPurchaseListState.filters.from, to: inventoryPurchaseListState.filters.to }}
          onChange={(range) => {
            inventoryPurchaseListState.setFilter("from", range.from);
            inventoryPurchaseListState.setFilter("to", range.to);
          }}
        />
        <div className="flex flex-wrap gap-3" aria-busy={inventoryPurchasesQuery.isFetching}>
          <Card className="px-4 py-2">
            <p className="text-xs text-stone-500">Total for selection</p>
            <p className="text-lg font-semibold tabular-nums">
              {totalsReady ? money(inventoryPurchasesQuery.data.totalCost) : "—"}
            </p>
            <p className="text-xs text-stone-500">All matching purchases, across all pages</p>
          </Card>
          <Card className="px-4 py-2">
            <p className="text-xs text-stone-500">All-time total cost</p>
            <p className="text-lg font-semibold tabular-nums">
              {totalsReady ? money(inventoryPurchasesQuery.data.allTimeTotalCost) : "—"}
            </p>
            <p className="text-xs text-stone-500">All purchases, regardless of filters</p>
          </Card>
        </div>
      </div>
      <DataTable
        caption="Inventory purchases"
        columns={columns}
        data={inventoryPurchasesQuery.data?.items}
        meta={inventoryPurchasesQuery.data?.meta}
        isLoading={inventoryPurchasesQuery.isLoading}
        isFetching={inventoryPurchasesQuery.isFetching}
        error={inventoryPurchasesQuery.error}
        onRetry={() => void inventoryPurchasesQuery.refetch()}
        sorting={inventoryPurchaseListState.sorting}
        onSortingChange={inventoryPurchaseListState.setSorting}
        page={inventoryPurchaseListState.page}
        onPageChange={inventoryPurchaseListState.setPage}
        limit={inventoryPurchaseListState.limit}
        onLimitChange={inventoryPurchaseListState.setLimit}
        getRowId={(purchase) => purchase.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={inventoryPurchaseListState.search}
              onChange={inventoryPurchaseListState.setSearch}
              placeholder="Search item name or vendor"
            />
            <Select
              aria-label="Payment method"
              className="w-40"
              value={inventoryPurchaseListState.filters.paymentMethod ?? ""}
              onChange={(event) =>
                inventoryPurchaseListState.setFilter(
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
            title="No purchases in this period"
            description="Adjust the dates or filters, or record a purchase."
          />
        }
      />
      {canWrite && (
        <>
          <InventoryPurchaseDialog
            open={isInventoryPurchaseDialogOpen}
            purchase={editingInventoryPurchase}
            onClose={() => setInventoryPurchaseDialogOpen(false)}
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
            loading={deleteInventoryPurchaseMutation.isPending}
            onClose={() => setDeleting(null)}
            onConfirm={() => {
              if (!deleting) return;
              deleteInventoryPurchaseMutation.mutate(deleting.id, {
                onSuccess: () => {
                  setDeleting(null);
                  if (inventoryPurchaseListState.page > 1 && inventoryPurchasesQuery.data?.items.length === 1) inventoryPurchaseListState.setPage(inventoryPurchaseListState.page - 1);
                },
              });
            }}
          />
        </>
      )}
    </>
  );
}
