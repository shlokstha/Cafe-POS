import type { ColumnDef } from "@tanstack/react-table";
import { Archive, Pencil, Star } from "lucide-react";
import { Link } from "react-router";
import { ActiveBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { Badge } from "@/components/ui";
import type { Variant } from "../types/variant.types";

interface Handlers {
  money: (v: string) => string;
  onEdit: (v: Variant) => void;
  onSetDefault: (v: Variant) => void;
  onArchive: (v: Variant) => void;
}

export function variantColumns({
  money,
  onEdit,
  onSetDefault,
  onArchive,
}: Handlers): ColumnDef<Variant, unknown>[] {
  return [
    {
      id: "name",
      header: "Variant",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-stone-900">{row.original.name}</span>
          {row.original.isDefault && <Badge tone="brand">Default</Badge>}
        </div>
      ),
    },
    {
      id: "product",
      header: "Product",
      cell: ({ row }) => (
        <Link
          to={`/products/${row.original.product.id}`}
          className="text-brand-700 hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {row.original.product.name}
        </Link>
      ),
    },
    {
      id: "price",
      header: "Price",
      enableSorting: true,
      cell: ({ row }) => <span className="tabular-nums">{money(row.original.price)}</span>,
    },
    {
      id: "displayOrder",
      header: "Order",
      enableSorting: true,
      cell: ({ row }) => row.original.displayOrder,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <ActiveBadge active={row.original.isActive} />,
    },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => {
        const v = row.original;
        return (
          <RowActions
            items={[
              { label: "Edit", icon: <Pencil className="size-4" />, onSelect: () => onEdit(v) },
              {
                label: "Make default",
                icon: <Star className="size-4" />,
                onSelect: () => onSetDefault(v),
                hidden: v.isDefault,
              },
              {
                label: "Archive",
                icon: <Archive className="size-4" />,
                onSelect: () => onArchive(v),
                danger: true,
              },
            ]}
          />
        );
      },
    },
  ];
}
