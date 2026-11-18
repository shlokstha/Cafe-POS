import { useMemo } from "react";
import { useNavigate } from "react-router";
import { ShoppingCart } from "lucide-react";
import { DateRangeFilter, type DateRange } from "@/components/common/date-range-filter";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Select } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { ORDER_STATUS_LABEL, ORDER_TYPE_LABEL, PAYMENT_STATUS_LABEL, shiftDay } from "@/lib/format";
import type { OrderStatus, OrderType, PaymentStatus } from "@/types/api";
import { orderColumns } from "../components/order-columns";
import { useOrders } from "../hooks/use-orders";

interface OrderListFilters extends Record<string, unknown> {
  status?: OrderStatus;
  type?: OrderType;
  paymentStatus?: PaymentStatus;
  from?: string;
  to?: string;
}

export default function OrdersPage() {
  const navigate = useNavigate();
  const { money, timeZone, today } = useFormatters();
  const todayDate = today();
  const orderListState = useListState<OrderListFilters>({
    sortBy: "createdAt",
    sortOrder: "desc",
    filters: { from: shiftDay(todayDate, -6), to: todayDate },
  });
  const ordersQuery = useOrders(orderListState.params);
  const columns = useMemo(() => orderColumns({ money, timeZone }), [money, timeZone]);
  const dateRange: DateRange = { from: orderListState.filters.from ?? todayDate, to: orderListState.filters.to ?? todayDate };

  return (
    <>
      <PageHeader
        title="Orders"
        description="Search order history by number, customer, date, type and status."
        actions={
          <Button onClick={() => navigate("/pos")}>
            <ShoppingCart className="size-4" />
            New order
          </Button>
        }
      />
      <DataTable
        caption="Orders"
        columns={columns}
        data={ordersQuery.data?.items}
        meta={ordersQuery.data?.meta}
        isLoading={ordersQuery.isLoading}
        isFetching={ordersQuery.isFetching}
        error={ordersQuery.error}
        onRetry={() => void ordersQuery.refetch()}
        sorting={orderListState.sorting}
        onSortingChange={orderListState.setSorting}
        page={orderListState.page}
        onPageChange={orderListState.setPage}
        limit={orderListState.limit}
        onLimitChange={orderListState.setLimit}
        getRowId={(order) => order.id}
        onRowClick={(order) => navigate(`/orders/${order.id}`)}
        toolbar={({ columnToggle }) => (
          <div className="space-y-3">
            <DateRangeFilter
              today={todayDate}
              value={dateRange}
              onChange={(selectedDateRange) => {
                orderListState.setFilter("from", selectedDateRange.from);
                orderListState.setFilter("to", selectedDateRange.to);
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={orderListState.search}
                onChange={orderListState.setSearch}
                placeholder="Order no., customer or phone"
              />
              <Select
                aria-label="Status"
                className="w-40"
                value={orderListState.filters.status ?? ""}
                onChange={(event) =>
                  orderListState.setFilter("status", (event.target.value || undefined) as OrderStatus | undefined)
                }
              >
                <option value="">All statuses</option>
                {Object.entries(ORDER_STATUS_LABEL).map(([orderStatus, statusLabel]) => (
                  <option key={orderStatus} value={orderStatus}>
                    {statusLabel}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Order type"
                className="w-36"
                value={orderListState.filters.type ?? ""}
                onChange={(event) =>
                  orderListState.setFilter("type", (event.target.value || undefined) as OrderType | undefined)
                }
              >
                <option value="">All types</option>
                {Object.entries(ORDER_TYPE_LABEL).map(([orderType, typeLabel]) => (
                  <option key={orderType} value={orderType}>
                    {typeLabel}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Payment status"
                className="w-44"
                value={orderListState.filters.paymentStatus ?? ""}
                onChange={(event) =>
                  orderListState.setFilter(
                    "paymentStatus",
                    (event.target.value || undefined) as PaymentStatus | undefined,
                  )
                }
              >
                <option value="">All payments</option>
                {Object.entries(PAYMENT_STATUS_LABEL).map(([paymentStatus, paymentStatusLabel]) => (
                  <option key={paymentStatus} value={paymentStatus}>
                    {paymentStatusLabel}
                  </option>
                ))}
              </Select>
              <div className="ml-auto">{columnToggle}</div>
            </div>
          </div>
        )}
        emptyState={
          <EmptyState title="No orders found" description="Adjust the date range or filters." />
        }
      />
    </>
  );
}
