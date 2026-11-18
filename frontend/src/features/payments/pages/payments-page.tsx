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

interface PaymentFilters extends Record<string, unknown> {
  method?: PaymentMethod;
  receivedById?: string;
  from?: string;
  to?: string;
}

export default function PaymentsPage() {
  const { can } = useAuth();
  const { money, timeZone, today } = useFormatters();
  const todayDate = today();
  const paymentListState = useListState<PaymentFilters>({
    sortBy: "createdAt",
    sortOrder: "desc",
    filters: { from: todayDate, to: todayDate },
  });
  const paymentsQuery = usePayments(paymentListState.params);
  const staffOptionsQuery = useStaffOptions(can("staff:read"));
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
  const totals = paymentsQuery.data?.totals;
  const net = totals ? Number(totals.collected) - Number(totals.refunded) : 0;
  const hasDates = Boolean(paymentListState.filters.from && paymentListState.filters.to);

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
        data={paymentsQuery.data?.items}
        meta={paymentsQuery.data?.meta}
        isLoading={paymentsQuery.isLoading}
        isFetching={paymentsQuery.isFetching}
        error={paymentsQuery.error}
        onRetry={() => void paymentsQuery.refetch()}
        sorting={paymentListState.sorting}
        onSortingChange={paymentListState.setSorting}
        page={paymentListState.page}
        onPageChange={paymentListState.setPage}
        limit={paymentListState.limit}
        onLimitChange={paymentListState.setLimit}
        getRowId={(payment) => payment.id}
        toolbar={({ columnToggle }) => (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={paymentListState.search}
                onChange={paymentListState.setSearch}
                placeholder="Order number or reference"
              />
              <Select
                aria-label="Payment method"
                className="w-40"
                value={paymentListState.filters.method ?? ""}
                onChange={(event) =>
                  paymentListState.setFilter(
                    "method",
                    (event.target.value || undefined) as PaymentMethod | undefined,
                  )
                }
              >
                <option value="">All methods</option>
                {(Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[]).map((paymentMethod) => (
                  <option key={paymentMethod} value={paymentMethod}>
                    {PAYMENT_METHOD_LABEL[paymentMethod]}
                  </option>
                ))}
              </Select>
              {staffOptionsQuery.data && (
                <Select
                  aria-label="Received by"
                  className="w-44"
                  value={paymentListState.filters.receivedById ?? ""}
                  onChange={(event) => paymentListState.setFilter("receivedById", event.target.value || undefined)}
                >
                  <option value="">All staff</option>
                  {staffOptionsQuery.data.map((staffOption) => (
                    <option key={staffOption.id} value={staffOption.id}>
                      {staffOption.name}
                    </option>
                  ))}
                </Select>
              )}
              <div className="ml-auto">{columnToggle}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <DateRangeFilter
                today={todayDate}
                value={{ from: paymentListState.filters.from ?? todayDate, to: paymentListState.filters.to ?? todayDate }}
                onChange={(dateRange) => {
                  paymentListState.setFilter("from", dateRange.from);
                  paymentListState.setFilter("to", dateRange.to);
                }}
              />
              {hasDates && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    paymentListState.setFilter("from", undefined);
                    paymentListState.setFilter("to", undefined);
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
