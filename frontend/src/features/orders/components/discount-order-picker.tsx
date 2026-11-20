import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { OrderStatusBadge } from "@/components/common/status-badges";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Dialog } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { useOrders } from "../hooks/use-orders";
import type { OrderListItem } from "../types/order.types";

export function DiscountOrderPicker({
  onSelect,
  onClose,
}: {
  onSelect: (orderId: string) => void;
  onClose: () => void;
}) {
  const { money } = useFormatters();
  const list = useListState({ sortBy: "createdAt", sortOrder: "desc" });
  const ordersQuery = useOrders({ ...list.params, status: "OPEN,HELD", paymentStatus: "UNPAID" });
  const columns = useMemo<ColumnDef<OrderListItem, unknown>[]>(
    () => [
      { accessorKey: "orderNumber", header: "Order" },
      {
        id: "customer",
        header: "Customer",
        cell: ({ row }) => row.original.customerName ?? row.original.customer?.name ?? "Walk-in",
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <OrderStatusBadge status={row.original.status} />,
      },
      { id: "total", header: "Total", cell: ({ row }) => money(row.original.total) },
      {
        id: "actions",
        header: "",
        enableHiding: false,
        cell: ({ row }) => (
          <Button
            size="sm"
            variant="outline"
            disabled={Number(row.original.amountPaid) > 0 || row.original.itemCount === 0}
            onClick={() => onSelect(row.original.id)}
          >
            Select order
          </Button>
        ),
      },
    ],
    [money, onSelect],
  );

  return (
    <Dialog
      open
      onClose={onClose}
      title="Choose an order"
      size="xl"
      description="Only open or held orders without recorded payments can be discounted. Search all dates by order number or customer."
    >
      <DataTable
        caption="Orders available for discount"
        columns={columns}
        data={ordersQuery.data?.items}
        meta={ordersQuery.data?.meta}
        isLoading={ordersQuery.isLoading}
        isFetching={ordersQuery.isFetching}
        error={ordersQuery.error}
        onRetry={() => void ordersQuery.refetch()}
        sorting={list.sorting}
        onSortingChange={list.setSorting}
        page={list.page}
        onPageChange={list.setPage}
        limit={list.limit}
        onLimitChange={list.setLimit}
        getRowId={(order) => order.id}
        toolbar={() => (
          <SearchInput
            value={list.search}
            onChange={list.setSearch}
            placeholder="Order number or customer"
          />
        )}
        emptyState={
          <EmptyState
            title="No eligible orders"
            description="Create an order in POS or try a different search."
          />
        }
      />
    </Dialog>
  );
}
