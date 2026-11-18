import type { ColumnDef } from "@tanstack/react-table";
import { Paperclip, Pencil, Trash2 } from "lucide-react";
import { PaymentMethodBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { formatDate } from "@/lib/format";
import type { Expense } from "../types/expense.types";

interface ExpenseColumnsOptions {
  money: (inputValue: string) => string;
  canWrite: boolean;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}

export function expenseColumns({
  money,
  canWrite,
  onEdit,
  onDelete,
}: ExpenseColumnsOptions): ColumnDef<Expense, unknown>[] {
  return [
    {
      id: "expenseDate",
      header: "Date",
      enableSorting: true,
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatDate(`${row.original.expenseDate}T00:00:00Z`, "UTC")}
        </span>
      ),
    },
    {
      id: "description",
      header: "Description",
      enableHiding: false,
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-stone-900">{row.original.description}</p>
          {row.original.vendor && <p className="text-xs text-stone-500">{row.original.vendor}</p>}
        </div>
      ),
    },
    { id: "category", header: "Category", cell: ({ row }) => row.original.category.name },
    {
      id: "paymentMethod",
      header: "Paid with",
      cell: ({ row }) => <PaymentMethodBadge method={row.original.paymentMethod} />,
    },
    {
      id: "amount",
      header: "Amount",
      enableSorting: true,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{money(row.original.amount)}</span>
      ),
    },
    {
      id: "receipt",
      header: "Receipt",
      cell: ({ row }) =>
        row.original.receiptUrl ? (
          <a
            href={row.original.receiptUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="text-brand-700 inline-flex items-center gap-1 hover:underline"
          >
            <Paperclip className="size-3.5" />
            View
          </a>
        ) : (
          <span className="text-stone-400">—</span>
        ),
    },
    { id: "createdBy", header: "Recorded by", cell: ({ row }) => row.original.createdBy.name },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => (
        <RowActions
          items={[
            {
              label: "Edit",
              icon: <Pencil className="size-4" />,
              onSelect: () => onEdit(row.original),
              hidden: !canWrite,
            },
            {
              label: "Delete",
              icon: <Trash2 className="size-4" />,
              onSelect: () => onDelete(row.original),
              danger: true,
              hidden: !canWrite,
            },
          ]}
        />
      ),
    },
  ];
}
