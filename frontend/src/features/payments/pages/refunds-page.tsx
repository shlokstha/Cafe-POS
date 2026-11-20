import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Link } from "react-router";
import { DateRangeFilter } from "@/components/common/date-range-filter";
import { PageHeader } from "@/components/common/page-header";
import { PaymentMethodBadge } from "@/components/common/status-badges";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Select } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { formatDateTime, PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { PaymentMethod } from "@/types/api";
import { RefundDialog } from "../components/refund-dialog";
import { RefundPaymentSelector } from "../components/refund-payment-selector";
import { useRefunds } from "../hooks/use-payments";
import type { RefundablePayment, RefundRecord } from "../types/payment.types";

interface RefundFilters extends Record<string, unknown> {
  method?: PaymentMethod;
  from?: string;
  to?: string;
}

type RefundWorkflow = { step: "select" } | { step: "refund"; payment: RefundablePayment } | null;

export default function RefundsPage() {
  const { can } = useAuth();
  const { money, timeZone, today } = useFormatters();
  const todayDate = today();
  const canRead = can("reports:read");
  const canReadOrders = can("orders:read");
  const canRefund = canRead && can("payments:refund");
  const refundListState = useListState<RefundFilters>({
    sortBy: "createdAt",
    sortOrder: "desc",
    filters: { from: todayDate, to: todayDate },
  });
  const refundsQuery = useRefunds(refundListState.params, canRead);
  const [workflow, setWorkflow] = useState<RefundWorkflow>(null);
  const columns = useMemo<ColumnDef<RefundRecord, unknown>[]>(
    () => [
      {
        id: "createdAt",
        header: "Refund date",
        enableSorting: true,
        enableHiding: false,
        cell: ({ row }) => (
          <span className="whitespace-nowrap">
            {formatDateTime(row.original.createdAt, timeZone)}
          </span>
        ),
      },
      {
        id: "order",
        header: "Order",
        cell: ({ row }) =>
          canReadOrders ? (
            <Link
              to={`/orders/${row.original.payment.order.id}`}
              className="text-brand-700 font-medium hover:underline"
            >
              {row.original.payment.order.orderNumber}
            </Link>
          ) : (
            row.original.payment.order.orderNumber
          ),
      },
      {
        id: "amount",
        header: "Refund amount",
        enableSorting: true,
        cell: ({ row }) => (
          <span className="font-medium text-red-700 tabular-nums">
            {money(row.original.amount)}
          </span>
        ),
      },
      {
        id: "method",
        header: "Refund method",
        enableSorting: true,
        cell: ({ row }) => <PaymentMethodBadge method={row.original.method} />,
      },
      {
        id: "reason",
        header: "Reason",
        cell: ({ row }) => (
          <span className="block max-w-sm break-words whitespace-pre-wrap">
            {row.original.reason}
          </span>
        ),
      },
      { id: "issuedBy", header: "Issued by", cell: ({ row }) => row.original.issuedBy.name },
    ],
    [money, timeZone, canReadOrders],
  );

  if (!canRead) {
    return (
      <EmptyState
        title="Refund reports unavailable"
        description="You need reports access to view order refunds."
      />
    );
  }

  return (
    <>
      <PageHeader
        title="Order Refunds"
        description="Track full and partial refunds by the date the refund was issued, not the original payment date."
        actions={
          canRefund && <Button onClick={() => setWorkflow({ step: "select" })}>Issue refund</Button>
        }
      />
      <p className="mb-4 text-sm text-stone-500">
        Dates use the business timezone ({timeZone}). Cash refunds require an open shift. Noncash
        refunds are recorded by staff, not verified with a payment provider.
      </p>
      <dl className="mb-4 max-w-sm rounded-xl border border-stone-200 bg-white px-4 py-3">
        <dt className="text-xs text-stone-500">Total refunded · all matching records</dt>
        <dd className="text-xl font-semibold tabular-nums" aria-live="polite">
          {refundsQuery.isFetching
            ? "Updating…"
            : refundsQuery.isError
              ? "Unavailable"
              : refundsQuery.data
                ? money(refundsQuery.data.totalAmount)
                : "—"}
        </dd>
      </dl>
      <DataTable
        caption="Order refunds"
        columns={columns}
        data={refundsQuery.data?.items}
        meta={refundsQuery.data?.meta}
        isLoading={refundsQuery.isLoading}
        isFetching={refundsQuery.isFetching}
        error={refundsQuery.error}
        onRetry={() => void refundsQuery.refetch()}
        sorting={refundListState.sorting}
        onSortingChange={refundListState.setSorting}
        page={refundListState.page}
        onPageChange={refundListState.setPage}
        limit={refundListState.limit}
        onLimitChange={refundListState.setLimit}
        getRowId={(refund) => refund.id}
        toolbar={({ columnToggle }) => (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={refundListState.search}
                onChange={refundListState.setSearch}
                placeholder="Search order refunds"
              />
              <Select
                aria-label="Refund method"
                className="w-40"
                value={refundListState.filters.method ?? ""}
                onChange={(event) =>
                  refundListState.setFilter(
                    "method",
                    (event.target.value || undefined) as PaymentMethod | undefined,
                  )
                }
              >
                <option value="">All methods</option>
                {(Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[]).map((method) => (
                  <option key={method} value={method}>
                    {PAYMENT_METHOD_LABEL[method]}
                  </option>
                ))}
              </Select>
              <div className="ml-auto">{columnToggle}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {refundListState.filters.from || refundListState.filters.to ? (
                <DateRangeFilter
                  today={todayDate}
                  value={{
                    from: refundListState.filters.from ?? todayDate,
                    to: refundListState.filters.to ?? todayDate,
                  }}
                  onChange={(range) => {
                    refundListState.setFilter("from", range.from);
                    refundListState.setFilter("to", range.to);
                  }}
                />
              ) : (
                <span className="text-sm text-stone-600">Showing all dates</span>
              )}
              {refundListState.filters.from || refundListState.filters.to ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    refundListState.setFilter("from", undefined);
                    refundListState.setFilter("to", undefined);
                  }}
                >
                  All dates
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    refundListState.setFilter("from", todayDate);
                    refundListState.setFilter("to", todayDate);
                  }}
                >
                  Choose dates
                </Button>
              )}
            </div>
          </div>
        )}
        emptyState={
          <EmptyState
            title="No refunds found"
            description="Try another date range or clear the filters. Issue a refund to record money returned against a payment."
          />
        }
      />
      {canRefund && workflow?.step === "select" && (
        <RefundPaymentSelector
          onClose={() => setWorkflow(null)}
          onSelect={(payment) =>
            setWorkflow({
              step: "refund",
              payment: { ...payment, orderNumber: payment.order.orderNumber },
            })
          }
        />
      )}
      {canRefund && workflow?.step === "refund" && (
        <RefundDialog payment={workflow.payment} onClose={() => setWorkflow(null)} />
      )}
    </>
  );
}
