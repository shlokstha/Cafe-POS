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

interface Filters extends Record<string, unknown> {
  status?: OrderStatus;
  type?: OrderType;
  paymentStatus?: PaymentStatus;
  from?: string;
  to?: string;
}

export default function OrdersPage() {
  const navigate = useNavigate();
  const { money, timeZone, today } = useFormatters();
  const t = today();
  const list = useListState<Filters>({
    sortBy: "createdAt",
    sortOrder: "desc",
    filters: { from: shiftDay(t, -6), to: t },
  });
  const query = useOrders(list.params);
  const columns = useMemo(() => orderColumns({ money, timeZone }), [money, timeZone]);
  const range: DateRange = { from: list.filters.from ?? t, to: list.filters.to ?? t };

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
        getRowId={(o) => o.id}
        onRowClick={(o) => navigate(`/orders/${o.id}`)}
        toolbar={({ columnToggle }) => (
          <div className="space-y-3">
            <DateRangeFilter
              today={t}
              value={range}
              onChange={(r) => {
                list.setFilter("from", r.from);
                list.setFilter("to", r.to);
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={list.search}
                onChange={list.setSearch}
                placeholder="Order no., customer or phone"
              />
              <Select
                aria-label="Status"
                className="w-40"
                value={list.filters.status ?? ""}
                onChange={(e) =>
                  list.setFilter("status", (e.target.value || undefined) as OrderStatus | undefined)
                }
              >
                <option value="">All statuses</option>
                {Object.entries(ORDER_STATUS_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Order type"
                className="w-36"
                value={list.filters.type ?? ""}
                onChange={(e) =>
                  list.setFilter("type", (e.target.value || undefined) as OrderType | undefined)
                }
              >
                <option value="">All types</option>
                {Object.entries(ORDER_TYPE_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Payment status"
                className="w-44"
                value={list.filters.paymentStatus ?? ""}
                onChange={(e) =>
                  list.setFilter(
                    "paymentStatus",
                    (e.target.value || undefined) as PaymentStatus | undefined,
                  )
                }
              >
                <option value="">All payments</option>
                {Object.entries(PAYMENT_STATUS_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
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
