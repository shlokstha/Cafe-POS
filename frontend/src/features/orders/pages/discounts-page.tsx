import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { DateRangeFilter } from "@/components/common/date-range-filter";
import { PageHeader } from "@/components/common/page-header";
import { OrderStatusBadge } from "@/components/common/status-badges";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Card, Select } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { formatDateTime, ORDER_STATUS_LABEL, shiftDay } from "@/lib/format";
import type { OrderStatus } from "@/types/api";
import { DiscountOrderPicker } from "../components/discount-order-picker";
import { OrderDiscountDialog } from "../components/order-discount-dialog";
import { useDiscountOrders } from "../hooks/use-orders";
import type { DiscountOrder } from "../types/order.types";

type DiscountFilters = { from: string; to: string; status?: OrderStatus };

export default function DiscountsPage() {
  const { can } = useAuth();
  const canApply = can("orders:create");
  const { money, timeZone, today } = useFormatters();
  const todayDate = today();
  const list = useListState<DiscountFilters>({
    sortBy: "createdAt",
    sortOrder: "desc",
    filters: { from: shiftDay(todayDate, -29), to: todayDate },
  });
  const discountsQuery = useDiscountOrders(list.params);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const columns = useMemo<ColumnDef<DiscountOrder, unknown>[]>(
    () => [
      {
        accessorKey: "orderNumber",
        header: "Order",
        cell: ({ row }) => (
          <Link
            to={`/orders/${row.original.id}`}
            className="text-brand-700 font-medium hover:underline"
          >
            {row.original.orderNumber}
          </Link>
        ),
      },
      {
        id: "createdAt",
        header: "Order created",
        enableSorting: true,
        cell: ({ row }) => formatDateTime(row.original.createdAt, timeZone),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <OrderStatusBadge status={row.original.status} />,
      },
      {
        id: "discount",
        header: "Discount",
        cell: ({ row }) =>
          row.original.discountType === "PERCENTAGE"
            ? `${Number(row.original.discountValue)}%`
            : "Fixed amount",
      },
      {
        id: "discountAmount",
        header: "Discount amount",
        enableSorting: true,
        cell: ({ row }) => money(row.original.discountAmount),
      },
      {
        accessorKey: "discountReason",
        header: "Reason",
        cell: ({ row }) => row.original.discountReason || "—",
      },
      {
        id: "total",
        header: "Order total",
        enableSorting: true,
        cell: ({ row }) => money(row.original.total),
      },
      {
        id: "actions",
        header: "",
        enableHiding: false,
        cell: ({ row }) =>
          canApply &&
          (row.original.status === "OPEN" || row.original.status === "HELD") &&
          Number(row.original.amountPaid) === 0 ? (
            <Button variant="outline" size="sm" onClick={() => setEditingOrderId(row.original.id)}>
              Edit discount
            </Button>
          ) : null,
      },
    ],
    [money, timeZone, canApply],
  );

  return (
    <>
      <PageHeader
        title="Order Discounts"
        description="View and manage order-level discounts. Discounts reduce sales; they are not added again as operating expenses. Dates refer to order creation, not when a discount was applied."
        actions={
          canApply && (
            <Button onClick={() => setPickerOpen(true)}>
              <Plus className="size-4" />
              Apply discount
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <DateRangeFilter
          today={todayDate}
          value={{ from: list.filters.from, to: list.filters.to }}
          onChange={(range) => {
            list.setFilter("from", range.from);
            list.setFilter("to", range.to);
          }}
        />
        <Card className="px-4 py-2">
          <p className="text-xs text-stone-500">Discounts for selection · all matching orders</p>
          <p className="text-lg font-semibold tabular-nums">
            {discountsQuery.isFetching
              ? "Updating…"
              : discountsQuery.isError
                ? "Unavailable"
                : discountsQuery.data
                  ? money(discountsQuery.data.totalAmount)
                  : "—"}
          </p>
        </Card>
      </div>
      <DataTable
        caption="Order discounts"
        columns={columns}
        data={discountsQuery.data?.items}
        meta={discountsQuery.data?.meta}
        isLoading={discountsQuery.isLoading}
        isFetching={discountsQuery.isFetching}
        error={discountsQuery.error}
        onRetry={() => void discountsQuery.refetch()}
        sorting={list.sorting}
        onSortingChange={list.setSorting}
        page={list.page}
        onPageChange={list.setPage}
        limit={list.limit}
        onLimitChange={list.setLimit}
        getRowId={(order) => order.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              placeholder="Order number or customer"
            />
            <Select
              aria-label="Order status"
              className="w-40"
              value={list.filters.status ?? ""}
              onChange={(event) =>
                list.setFilter(
                  "status",
                  (event.target.value || undefined) as OrderStatus | undefined,
                )
              }
            >
              <option value="">All statuses</option>
              {Object.entries(ORDER_STATUS_LABEL).map(([status, label]) => (
                <option key={status} value={status}>
                  {label}
                </option>
              ))}
            </Select>
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={
          <EmptyState
            title="No discounts found"
            description="Adjust the dates or search, or apply a discount to an eligible order."
          />
        }
      />
      {pickerOpen && (
        <DiscountOrderPicker
          onClose={() => setPickerOpen(false)}
          onSelect={(orderId) => {
            setPickerOpen(false);
            setEditingOrderId(orderId);
          }}
        />
      )}
      {editingOrderId && (
        <OrderDiscountDialog orderId={editingOrderId} onClose={() => setEditingOrderId(null)} />
      )}
    </>
  );
}
