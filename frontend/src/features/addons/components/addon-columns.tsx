import type { ColumnDef } from "@tanstack/react-table";
import { Archive, ArchiveRestore, Pencil } from "lucide-react";
import { ActiveBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import type { Addon } from "../types/addon.types";

interface Handlers {
  money: (v: string) => string;
  onEdit: (a: Addon) => void;
  onArchive: (a: Addon) => void;
  onRestore: (a: Addon) => void;
}

export function addonColumns({
  money,
  onEdit,
  onArchive,
  onRestore,
}: Handlers): ColumnDef<Addon, unknown>[] {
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
        const a = row.original;
        const archived = Boolean(a.archivedAt);
        return (
          <RowActions
            items={[
              {
                label: "Edit",
                icon: <Pencil className="size-4" />,
                onSelect: () => onEdit(a),
                hidden: archived,
              },
              {
                label: "Archive",
                icon: <Archive className="size-4" />,
                onSelect: () => onArchive(a),
                danger: true,
                hidden: archived,
              },
              {
                label: "Restore",
                icon: <ArchiveRestore className="size-4" />,
                onSelect: () => onRestore(a),
                hidden: !archived,
              },
            ]}
          />
        );
      },
    },
  ];
}
