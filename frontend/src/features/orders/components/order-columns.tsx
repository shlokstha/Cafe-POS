import type { ColumnDef } from "@tanstack/react-table";
import { Link } from "react-router";
import {
  OrderStatusBadge,
  OrderTypeBadge,
  PaymentStatusBadge,
} from "@/components/common/status-badges";
import { formatDateTime } from "@/lib/format";
import type { OrderListItem } from "../types/order.types";

export function orderColumns({
  money,
  timeZone,
}: {
  money: (amount: string) => string;
  timeZone?: string;
}): ColumnDef<OrderListItem, unknown>[] {
  return [
    {
      id: "orderNumber",
      header: "Order",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => (
        <Link
          to={`/orders/${row.original.id}`}
          className="text-brand-700 font-medium hover:underline"
          onClick={(event) => event.stopPropagation()}
        >
          {row.original.orderNumber}
        </Link>
      ),
    },
    { id: "type", header: "Type", cell: ({ row }) => <OrderTypeBadge type={row.original.type} /> },
    {
      id: "guest",
      header: "Table / customer",
      cell: ({ row }) => (
        <span className="text-stone-700">
          {row.original.table ? `Table ${row.original.table.name}` : ""}
          {row.original.table && row.original.customerName ? " · " : ""}
          {row.original.customerName ?? (row.original.table ? "" : "Walk-in")}
        </span>
      ),
    },
    { id: "items", header: "Items", cell: ({ row }) => row.original.itemCount },
    {
      id: "total",
      header: "Total",
      enableSorting: true,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{money(row.original.total)}</span>
      ),
    },
    {
      id: "balance",
      header: "Balance",
      cell: ({ row }) =>
        Number(row.original.balanceDue) > 0 ? (
          <span className="text-amber-700 tabular-nums">{money(row.original.balanceDue)}</span>
        ) : (
          <span className="text-stone-400">—</span>
        ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <OrderStatusBadge status={row.original.status} />,
    },
    {
      id: "paymentStatus",
      header: "Payment",
      cell: ({ row }) => <PaymentStatusBadge status={row.original.paymentStatus} />,
    },
    { id: "createdBy", header: "Staff", cell: ({ row }) => row.original.createdBy.name },
    {
      id: "createdAt",
      header: "Created",
      enableSorting: true,
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatDateTime(row.original.createdAt, timeZone)}
        </span>
      ),
    },
  ];
}
