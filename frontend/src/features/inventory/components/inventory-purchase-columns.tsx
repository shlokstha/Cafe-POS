import type { ColumnDef } from "@tanstack/react-table";
import { Paperclip, Pencil, Trash2 } from "lucide-react";
import { PaymentMethodBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { formatDate, formatDateTime } from "@/lib/format";
import type { InventoryPurchase } from "../types/inventory-purchase.types";

interface InventoryPurchaseColumnsOptions {
  money: (value: string) => string;
  canWrite: boolean;
  onEdit: (purchase: InventoryPurchase) => void;
  onDelete: (purchase: InventoryPurchase) => void;
}

export function inventoryPurchaseColumns({
  money,
  canWrite,
  onEdit,
  onDelete,
}: InventoryPurchaseColumnsOptions): ColumnDef<InventoryPurchase, unknown>[] {
  return [
    {
      id: "purchaseDate",
      header: "Date",
      enableSorting: true,
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatDate(`${row.original.purchaseDate}T00:00:00Z`, "UTC")}
        </span>
      ),
    },
    {
      id: "itemName",
      header: "Item name",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => (
        <span className="font-medium text-stone-900">{row.original.itemName}</span>
      ),
    },
    {
      id: "quantity",
      header: "Quantity",
      cell: ({ row }) => <span className="tabular-nums">{row.original.quantity}</span>,
    },
    {
      id: "unitCost",
      header: "Cost per quantity",
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums">{money(row.original.unitCost)}</span>
      ),
    },
    {
      id: "totalCost",
      header: "Total cost",
      enableSorting: true,
      cell: ({ row }) => (
        <span className="font-medium whitespace-nowrap tabular-nums">
          {money(row.original.totalCost)}
        </span>
      ),
    },
    { id: "vendor", header: "Vendor", cell: ({ row }) => row.original.vendor || "—" },
    {
      id: "paymentMethod",
      header: "Paid with",
      cell: ({ row }) => <PaymentMethodBadge method={row.original.paymentMethod} />,
    },
    {
      id: "notes",
      header: "Notes",
      cell: ({ row }) => (
        <p className="max-w-64 min-w-32 whitespace-pre-wrap">{row.original.notes || "—"}</p>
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
      id: "createdAt",
      header: "Recorded at",
      enableSorting: true,
      cell: ({ row }) => (
        <span className="whitespace-nowrap">{formatDateTime(row.original.createdAt)}</span>
      ),
    },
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
