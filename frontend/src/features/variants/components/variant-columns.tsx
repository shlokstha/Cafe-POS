import type { ColumnDef } from "@tanstack/react-table";
import { Archive, Pencil, Star } from "lucide-react";
import { Link } from "react-router";
import { ActiveBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { Badge } from "@/components/ui";
import type { Variant } from "../types/variant.types";

interface VariantColumnsOptions {
  money: (inputValue: string) => string;
  onEdit: (variant: Variant) => void;
  onSetDefault: (variant: Variant) => void;
  onArchive: (variant: Variant) => void;
}

export function variantColumns({
  money,
  onEdit,
  onSetDefault,
  onArchive,
}: VariantColumnsOptions): ColumnDef<Variant, unknown>[] {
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
          onClick={(event) => event.stopPropagation()}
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
        const variant = row.original;
        return (
          <RowActions
            items={[
              { label: "Edit", icon: <Pencil className="size-4" />, onSelect: () => onEdit(variant) },
              {
                label: "Make default",
                icon: <Star className="size-4" />,
                onSelect: () => onSetDefault(variant),
                hidden: variant.isDefault,
              },
              {
                label: "Archive",
                icon: <Archive className="size-4" />,
                onSelect: () => onArchive(variant),
                danger: true,
              },
            ]}
          />
        );
      },
    },
  ];
}
