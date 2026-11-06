import { useMemo, useState } from "react";
import { DateRangeFilter } from "@/components/common/date-range-filter";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Select } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { PaymentMethod } from "@/types/api";
import { paymentColumns } from "../components/payments-columns";
import { RefundDialog } from "../components/refund-dialog";
import { usePayments } from "../hooks/use-payments";
import { useStaffOptions } from "@/features/staff";
import type { Payment } from "../types/payment.types";

interface Filters extends Record<string, unknown> {
  method?: PaymentMethod;
  receivedById?: string;
  from?: string;
  to?: string;
}

export default function PaymentsPage() {
  const { can } = useAuth();
  const { money, timeZone, today } = useFormatters();
  const t = today();
  const list = useListState<Filters>({
    sortBy: "createdAt",
    sortOrder: "desc",
    filters: { from: t, to: t },
  });
  const query = usePayments(list.params);
  const staff = useStaffOptions(can("staff:read"));
  const [refunding, setRefunding] = useState<Payment | null>(null);

  const columns = useMemo(
    () =>
      paymentColumns({
        money,
        timeZone,
        canRefund: can("payments:refund"),
        onRefund: setRefunding,
      }),
    [money, timeZone, can],
  );
  const totals = query.data?.totals;
  const net = totals ? Number(totals.collected) - Number(totals.refunded) : 0;
  const hasDates = Boolean(list.filters.from && list.filters.to);

  return (
    <>
      <PageHeader
        title="Payments"
        description="Every payment recorded at the till. Card, QR and wallet payments are recorded by staff, not verified with a provider."
      />
      <dl className="mb-4 grid grid-cols-3 gap-3 text-sm sm:max-w-xl">
        <div className="rounded-xl border border-stone-200 bg-white px-4 py-3">
          <dt className="text-xs text-stone-500">Collected</dt>
          <dd className="font-semibold tabular-nums">{money(totals?.collected)}</dd>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white px-4 py-3">
          <dt className="text-xs text-stone-500">Refunded</dt>
          <dd className="font-semibold tabular-nums">{money(totals?.refunded)}</dd>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white px-4 py-3">
          <dt className="text-xs text-stone-500">Net</dt>
          <dd className="font-semibold tabular-nums">{money(net)}</dd>
        </div>
      </dl>

      <DataTable
        caption="Payments"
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
        getRowId={(p) => p.id}
        toolbar={({ columnToggle }) => (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={list.search}
                onChange={list.setSearch}
                placeholder="Order number or reference"
              />
              <Select
                aria-label="Payment method"
                className="w-40"
                value={list.filters.method ?? ""}
                onChange={(e) =>
                  list.setFilter(
                    "method",
                    (e.target.value || undefined) as PaymentMethod | undefined,
                  )
                }
              >
                <option value="">All methods</option>
                {(Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABEL[m]}
                  </option>
                ))}
              </Select>
              {staff.data && (
                <Select
                  aria-label="Received by"
                  className="w-44"
                  value={list.filters.receivedById ?? ""}
                  onChange={(e) => list.setFilter("receivedById", e.target.value || undefined)}
                >
                  <option value="">All staff</option>
                  {staff.data.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </Select>
              )}
              <div className="ml-auto">{columnToggle}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <DateRangeFilter
                today={t}
                value={{ from: list.filters.from ?? t, to: list.filters.to ?? t }}
                onChange={(r) => {
                  list.setFilter("from", r.from);
                  list.setFilter("to", r.to);
                }}
              />
              {hasDates && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    list.setFilter("from", undefined);
                    list.setFilter("to", undefined);
                  }}
                >
                  All dates
                </Button>
              )}
            </div>
          </div>
        )}
        emptyState={
          <EmptyState
            title="No payments found"
            description="Try another date range or clear the filters."
          />
        }
      />

      <RefundDialog
        payment={refunding && { ...refunding, orderNumber: refunding.order.orderNumber }}
        onClose={() => setRefunding(null)}
      />
    </>
  );
}
