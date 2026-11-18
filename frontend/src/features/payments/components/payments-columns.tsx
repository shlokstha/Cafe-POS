import type { ColumnDef } from "@tanstack/react-table";
import { Link } from "react-router";
import { RotateCcw } from "lucide-react";
import { PaymentMethodBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { formatDateTime } from "@/lib/format";
import type { Payment } from "../types/payment.types";

interface PaymentColumnsOptions {
  money: (inputValue: string | number | null | undefined) => string;
  timeZone?: string;
  canRefund: boolean;
  onRefund: (payment: Payment) => void;
}

export function paymentColumns({
  money,
  timeZone,
  canRefund,
  onRefund,
}: PaymentColumnsOptions): ColumnDef<Payment, unknown>[] {
  return [
    {
      id: "createdAt",
      header: "Time",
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
      cell: ({ row }) => (
        <Link
          to={`/orders/${row.original.order.id}`}
          className="text-brand-700 font-medium hover:underline"
        >
          {row.original.order.orderNumber}
        </Link>
      ),
    },
    {
      id: "method",
      header: "Method",
      enableSorting: true,
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-0.5">
          <PaymentMethodBadge method={row.original.method} />
          {row.original.method !== "CASH" && (
            <span className="text-[11px] text-stone-400">Recorded, not verified</span>
          )}
        </div>
      ),
    },
    {
      id: "amount",
      header: "Amount",
      enableSorting: true,
      cell: ({ row }) => (
        <div className="tabular-nums">
          <span className="font-medium">{money(row.original.amount)}</span>
          {row.original.tenderedAmount && (
            <span className="block text-xs text-stone-500">
              Tendered {money(row.original.tenderedAmount)} · change{" "}
              {money(row.original.changeAmount)}
            </span>
          )}
        </div>
      ),
    },
    {
      id: "refunded",
      header: "Refunded",
      cell: ({ row }) =>
        Number(row.original.amountRefunded) > 0 ? (
          <span className="text-red-700 tabular-nums">{money(row.original.amountRefunded)}</span>
        ) : (
          <span className="text-stone-400">—</span>
        ),
    },
    {
      id: "reference",
      header: "Reference",
      cell: ({ row }) => row.original.reference ?? <span className="text-stone-400">—</span>,
    },
    { id: "receivedBy", header: "Received by", cell: ({ row }) => row.original.receivedBy.name },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => (
        <RowActions
          items={[
            {
              label: "Refund",
              icon: <RotateCcw className="size-4" />,
              onSelect: () => onRefund(row.original),
              danger: true,
              hidden: !canRefund || Number(row.original.refundable) <= 0,
            },
          ]}
        />
      ),
    },
  ];
}
