import type { ColumnDef } from "@tanstack/react-table";
import { Archive, ArchiveRestore, Pencil } from "lucide-react";
import { ActiveBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import type { Addon } from "../types/addon.types";

interface AddonColumnsOptions {
  money: (inputValue: string) => string;
  onEdit: (addon: Addon) => void;
  onArchive: (addon: Addon) => void;
  onRestore: (addon: Addon) => void;
}

export function addonColumns({
  money,
  onEdit,
  onArchive,
  onRestore,
}: AddonColumnsOptions): ColumnDef<Addon, unknown>[] {
  return [
    {
      id: "name",
      header: "Name",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      id: "price",
      header: "Price",
      enableSorting: true,
      cell: ({ row }) => <span className="tabular-nums">{money(row.original.price)}</span>,
    },
    { id: "groupCount", header: "Groups", cell: ({ row }) => row.original.groupCount },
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
        const addon = row.original;
        const archived = Boolean(addon.archivedAt);
        return (
          <RowActions
            items={[
              {
                label: "Edit",
                icon: <Pencil className="size-4" />,
                onSelect: () => onEdit(addon),
                hidden: archived,
              },
              {
                label: "Archive",
                icon: <Archive className="size-4" />,
                onSelect: () => onArchive(addon),
                danger: true,
                hidden: archived,
              },
              {
                label: "Restore",
                icon: <ArchiveRestore className="size-4" />,
                onSelect: () => onRestore(addon),
                hidden: !archived,
              },
            ]}
          />
        );
      },
    },
  ];
}
