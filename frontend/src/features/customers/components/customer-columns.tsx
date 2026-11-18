import type { ColumnDef } from "@tanstack/react-table";
import { Eye, Pencil } from "lucide-react";
import { RowActions } from "@/components/tables";
import { formatDate } from "@/lib/format";
import type { Customer } from "../types/customer.types";

interface CustomerColumnsOptions {
  onView: (customer: Customer) => void;
  onEdit?: (customer: Customer) => void;
}

export function customerColumns({ onView, onEdit }: CustomerColumnsOptions): ColumnDef<Customer, unknown>[] {
  return [
    {
      id: "name",
      header: "Name",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => <span className="font-medium text-stone-900">{row.original.name}</span>,
    },
    { id: "phone", header: "Phone", cell: ({ row }) => row.original.phone ?? "—" },
    { id: "email", header: "Email", cell: ({ row }) => row.original.email ?? "—" },
    { id: "orderCount", header: "Orders", cell: ({ row }) => row.original.orderCount },
    {
      id: "createdAt",
      header: "Created",
      enableSorting: true,
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => (
        <RowActions
          items={[
            {
              label: "View",
              icon: <Eye className="size-4" />,
              onSelect: () => onView(row.original),
            },
            {
              label: "Edit",
              icon: <Pencil className="size-4" />,
              onSelect: () => onEdit?.(row.original),
              hidden: !onEdit,
            },
          ]}
        />
      ),
    },
  ];
}
