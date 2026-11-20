import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { PaymentMethodBadge } from "@/components/common/status-badges";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Dialog } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { formatDateTime } from "@/lib/format";
import { usePayments } from "../hooks/use-payments";
import type { Payment } from "../types/payment.types";

interface RefundPaymentSelectorProps {
  onClose: () => void;
  onSelect: (payment: Payment) => void;
}

/** Mount only while selecting a payment: fetch one server page, never all payments. */
export function RefundPaymentSelector({ onClose, onSelect }: RefundPaymentSelectorProps) {
  const { can } = useAuth();
  const { money, timeZone } = useFormatters();
  const paymentListState = useListState({ sortBy: "createdAt", sortOrder: "desc" });
  const canSelect = can("reports:read") && can("payments:refund");
  const paymentsQuery = usePayments(paymentListState.params, canSelect);
  const columns = useMemo<ColumnDef<Payment, unknown>[]>(
    () => [
      { id: "order", header: "Order", cell: ({ row }) => row.original.order.orderNumber },
      {
        id: "createdAt",
        header: "Collected at",
        enableSorting: true,
        cell: ({ row }) => formatDateTime(row.original.createdAt, timeZone),
      },
      {
        id: "method",
        header: "Method",
        enableSorting: true,
        cell: ({ row }) => <PaymentMethodBadge method={row.original.method} />,
      },
      {
        id: "amount",
        header: "Collected",
        enableSorting: true,
        cell: ({ row }) => money(row.original.amount),
      },
      { id: "refunded", header: "Refunded", cell: ({ row }) => money(row.original.amountRefunded) },
      {
        id: "refundable",
        header: "Refundable",
        cell: ({ row }) => money(Number(row.original.amount) - Number(row.original.amountRefunded)),
      },
      {
        id: "actions",
        header: "",
        enableHiding: false,
        cell: ({ row }) => (
          <Button
            size="sm"
            variant="outline"
            disabled={
              !canSelect ||
              paymentsQuery.isFetching ||
              Number(row.original.amount) <= Number(row.original.amountRefunded)
            }
            onClick={() => onSelect(row.original)}
            aria-label={`Select payment for ${row.original.order.orderNumber} collected ${money(row.original.amount)}`}
          >
            Select
          </Button>
        ),
      },
    ],
    [money, timeZone, onSelect, canSelect, paymentsQuery.isFetching],
  );

  return (
    <Dialog
      open={canSelect}
      onClose={onClose}
      title="Choose a payment to refund"
      description="Search all recorded payments by order number or reference. Fully refunded payments cannot be selected."
      size="xl"
      footer={
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
      }
    >
      <DataTable
        caption="Payments available for refund"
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
        toolbar={() => (
          <SearchInput
            value={paymentListState.search}
            onChange={paymentListState.setSearch}
            placeholder="Order number or reference"
          />
        )}
        emptyState={
          <EmptyState
            title="No payments found"
            description="Try a different order number or payment reference."
          />
        }
      />
    </Dialog>
  );
}
