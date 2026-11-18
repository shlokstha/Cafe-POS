import type { ColumnDef } from "@tanstack/react-table";
import { ArchiveRestore, Archive, FolderInput, Pencil } from "lucide-react";
import { ActiveBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { formatDate } from "@/lib/format";
import type { Category } from "../types/category.types";

interface CategoryColumnsOptions {
  onEdit: (category: Category) => void;
  onArchive: (category: Category) => void;
  onRestore: (category: Category) => void;
  onMove: (category: Category) => void;
}

export function categoryColumns({
  onEdit,
  onArchive,
  onRestore,
  onMove,
}: CategoryColumnsOptions): ColumnDef<Category, unknown>[] {
  return [
    {
      id: "name",
      header: "Name",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          {row.original.imageUrl ? (
            <img src={row.original.imageUrl} alt="" className="size-9 rounded-lg object-cover" />
          ) : (
            <div className="size-9 rounded-lg bg-stone-100" aria-hidden />
          )}
          <div>
            <p className="font-medium text-stone-900">{row.original.name}</p>
            {row.original.description && (
              <p className="max-w-xs truncate text-xs text-stone-500">{row.original.description}</p>
            )}
          </div>
        </div>
      ),
    },
    { id: "productCount", header: "Products", cell: ({ row }) => row.original.productCount },
    {
      id: "displayOrder",
      header: "Order",
      enableSorting: true,
      cell: ({ row }) => row.original.displayOrder,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <ActiveBadge active={row.original.isActive} archived={Boolean(row.original.archivedAt)} />
      ),
    },
    {
      id: "updatedAt",
      header: "Updated",
      enableSorting: true,
      cell: ({ row }) => formatDate(row.original.updatedAt),
    },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => {
        const category = row.original;
        const archived = Boolean(category.archivedAt);
        return (
          <RowActions
            items={[
              {
                label: "Edit",
                icon: <Pencil className="size-4" />,
                onSelect: () => onEdit(category),
                hidden: archived,
              },
              {
                label: "Move products",
                icon: <FolderInput className="size-4" />,
                onSelect: () => onMove(category),
                hidden: archived || category.productCount === 0,
              },
              {
                label: "Archive",
                icon: <Archive className="size-4" />,
                onSelect: () => onArchive(category),
                danger: true,
                hidden: archived,
              },
              {
                label: "Restore",
                icon: <ArchiveRestore className="size-4" />,
                onSelect: () => onRestore(category),
                hidden: !archived,
              },
            ]}
          />
        );
      },
    },
  ];
}
