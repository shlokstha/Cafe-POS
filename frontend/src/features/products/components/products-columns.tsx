import type { ColumnDef } from "@tanstack/react-table";
import { Archive, ArchiveRestore, Ban, CheckCircle2, Pencil } from "lucide-react";
import { ActiveBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { Badge } from "@/components/ui";
import type { ProductListItem } from "../types/product.types";

interface ProductColumnsOptions {
  money: (inputValue: string) => string;
  onEdit: (product: ProductListItem) => void;
  onToggleAvailability: (product: ProductListItem) => void;
  onArchive: (product: ProductListItem) => void;
  onRestore: (product: ProductListItem) => void;
}

export function productsColumns({
  money,
  onEdit,
  onToggleAvailability,
  onArchive,
  onRestore,
}: ProductColumnsOptions): ColumnDef<ProductListItem, unknown>[] {
  return [
    {
      id: "name",
      header: "Product",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => {
        const product = row.original;
        return (
          <div className="flex items-center gap-3">
            {product.imageUrl ? (
              <img src={product.imageUrl} alt="" className="size-10 rounded-lg object-cover" />
            ) : (
              <div className="size-10 rounded-lg bg-stone-100" aria-hidden />
            )}
            <div className="min-w-0">
              <p className="truncate font-medium text-stone-900">{product.name}</p>
              {product.sku && <p className="text-xs text-stone-500">SKU {product.sku}</p>}
            </div>
          </div>
        );
      },
    },
    { id: "category", header: "Category", cell: ({ row }) => row.original.category.name },
    {
      id: "basePrice",
      header: "Price",
      enableSorting: true,
      cell: ({ row }) =>
        row.original.pricingMode === "VARIANT_REQUIRED" ? (
          <span className="text-stone-500">Variant pricing</span>
        ) : (
          <span className="tabular-nums">{money(row.original.basePrice)}</span>
        ),
    },
    {
      id: "variantCount",
      header: "Variants",
      cell: ({ row }) =>
        row.original.pricingMode === "VARIANT_REQUIRED" && row.original.variantCount === 0 ? (
          <Badge tone="danger">None — not sellable</Badge>
        ) : (
          row.original.variantCount
        ),
    },
    {
      id: "addonGroupCount",
      header: "Add-on groups",
      cell: ({ row }) => row.original.addonGroupCount,
    },
    {
      id: "availability",
      header: "Availability",
      cell: ({ row }) =>
        row.original.isAvailable ? (
          <Badge tone="success">Available</Badge>
        ) : (
          <Badge tone="warning">Sold out</Badge>
        ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <ActiveBadge active={row.original.isActive} archived={Boolean(row.original.archivedAt)} />
      ),
    },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => {
        const product = row.original;
        const archived = Boolean(product.archivedAt);
        return (
          <RowActions
            items={[
              {
                label: "Edit",
                icon: <Pencil className="size-4" />,
                onSelect: () => onEdit(product),
                hidden: archived,
              },
              {
                label: product.isAvailable ? "Mark sold out" : "Mark available",
                icon: product.isAvailable ? (
                  <Ban className="size-4" />
                ) : (
                  <CheckCircle2 className="size-4" />
                ),
                onSelect: () => onToggleAvailability(product),
                hidden: archived,
              },
              {
                label: "Archive",
                icon: <Archive className="size-4" />,
                onSelect: () => onArchive(product),
                danger: true,
                hidden: archived,
              },
              {
                label: "Restore",
                icon: <ArchiveRestore className="size-4" />,
                onSelect: () => onRestore(product),
                hidden: !archived,
              },
            ]}
          />
        );
      },
    },
  ];
}
