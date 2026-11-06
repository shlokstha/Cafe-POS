import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Shift } from "../types/payment.types";

interface Options {
  money: (v: string | number | null | undefined) => string;
  timeZone?: string;
}

export function shiftColumns({ money, timeZone }: Options): ColumnDef<Shift, unknown>[] {
  return [
    {
      id: "cashier",
      header: "Cashier",
      enableHiding: false,
      cell: ({ row }) => <span className="font-medium">{row.original.user.name}</span>,
    },
    {
      id: "openedAt",
      header: "Opened",
      enableSorting: true,
      cell: ({ row }) => formatDateTime(row.original.openedAt, timeZone),
    },
    {
      id: "closedAt",
      header: "Closed",
      enableSorting: true,
      cell: ({ row }) => formatDateTime(row.original.closedAt, timeZone),
    },
    {
      id: "openingCash",
      header: "Opening cash",
      cell: ({ row }) => <span className="tabular-nums">{money(row.original.openingCash)}</span>,
    },
    {
      id: "expectedCash",
      header: "Expected",
      cell: ({ row }) =>
        row.original.expectedCash ? (
          <span className="tabular-nums">{money(row.original.expectedCash)}</span>
        ) : (
          "—"
        ),
    },
    {
      id: "closingCash",
      header: "Counted",
      cell: ({ row }) =>
        row.original.closingCash ? (
          <span className="tabular-nums">{money(row.original.closingCash)}</span>
        ) : (
          "—"
        ),
    },
    {
      id: "variance",
      header: "Variance",
      cell: ({ row }) => {
        const v = row.original.variance;
        if (v === null) return "—";
        const n = Number(v);
        return (
          <span
            className={cn(
              "font-medium tabular-nums",
              n < 0 ? "text-red-700" : n > 0 ? "text-amber-700" : "text-emerald-700",
            )}
          >
            {n > 0 ? "+" : ""}
            {money(v)}
          </span>
        );
      },
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) =>
        row.original.status === "OPEN" ? (
          <Badge tone="success">Open</Badge>
        ) : (
          <Badge tone="neutral">Closed</Badge>
        ),
    },
  ];
}
