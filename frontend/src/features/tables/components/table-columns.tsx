import type { ColumnDef } from "@tanstack/react-table";
import { Link } from "react-router";
import { Pencil, Power } from "lucide-react";
import { ActiveBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { Badge } from "@/components/ui";
import type { RestaurantTable } from "../types/table.types";

export function tableColumns({
  onEdit,
  onToggle,
}: {
  onEdit: (table: RestaurantTable) => void;
  onToggle: (table: RestaurantTable) => void;
}): ColumnDef<RestaurantTable, unknown>[] {
  return [
    {
      id: "name",
      header: "Table",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      id: "section",
      header: "Floor",
      enableSorting: true,
      cell: ({ row }) => row.original.section ?? "Unassigned",
    },
    {
      id: "capacity",
      header: "Seats",
      enableSorting: true,
      cell: ({ row }) => row.original.capacity,
    },
    {
      id: "occupancy",
      header: "Occupancy",
      cell: ({ row }) =>
        row.original.activeOrder ? (
          <Link
            to={`/orders/${row.original.activeOrder.id}`}
            className="text-brand-700 hover:underline"
            onClick={(event) => event.stopPropagation()}
          >
            <Badge tone="warning">Occupied · {row.original.activeOrder.orderNumber}</Badge>
          </Link>
        ) : !row.original.isActive || row.original.floorIsActive === false ? (
          <Badge tone="neutral">Hidden from POS</Badge>
        ) : (
          <Badge tone="success">Available</Badge>
        ),
    },
    {
      id: "sortOrder",
      header: "Order",
      enableSorting: true,
      cell: ({ row }) => row.original.sortOrder,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          <ActiveBadge active={row.original.isActive} />
          {row.original.floorIsActive === false && <Badge tone="warning">Inactive floor</Badge>}
        </div>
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
            },
            {
              label: row.original.isActive ? "Deactivate" : "Activate",
              icon: <Power className="size-4" />,
              onSelect: () => onToggle(row.original),
              danger: row.original.isActive,
            },
          ]}
        />
      ),
    },
  ];
}
