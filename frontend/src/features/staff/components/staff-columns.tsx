import type { ColumnDef } from "@tanstack/react-table";
import { KeyRound, Pencil, UserCheck, UserX } from "lucide-react";
import { ActiveBadge, RoleBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { Badge } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import type { StaffMember } from "../types/staff.types";

interface Handlers {
  /** Whether the current user may manage this row (role rules); self-edits limited separately. */
  canManageRow: (m: StaffMember) => boolean;
  currentUserId?: string;
  timeZone?: string;
  onEdit: (m: StaffMember) => void;
  onResetPassword: (m: StaffMember) => void;
  onToggleActive: (m: StaffMember) => void;
}

export function staffColumns({
  canManageRow,
  currentUserId,
  timeZone,
  onEdit,
  onResetPassword,
  onToggleActive,
}: Handlers): ColumnDef<StaffMember, unknown>[] {
  return [
    {
      id: "name",
      header: "Name",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-stone-900">
            {row.original.name}
            {row.original.id === currentUserId && (
              <span className="ml-1.5 text-xs font-normal text-stone-500">(you)</span>
            )}
          </p>
          <p className="text-xs text-stone-500">{row.original.email}</p>
        </div>
      ),
    },
    {
      id: "role",
      header: "Role",
      enableSorting: true,
      cell: ({ row }) => <RoleBadge role={row.original.role} />,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          <ActiveBadge active={row.original.isActive} />
          {row.original.mustChangePassword && <Badge tone="warning">Temp password</Badge>}
        </div>
      ),
    },
    {
      id: "lastLoginAt",
      header: "Last sign-in",
      enableSorting: true,
      cell: ({ row }) =>
        row.original.lastLoginAt ? formatDateTime(row.original.lastLoginAt, timeZone) : "Never",
    },
    {
      id: "createdAt",
      header: "Added",
      enableSorting: true,
      cell: ({ row }) => formatDateTime(row.original.createdAt, timeZone),
    },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => {
        const m = row.original;
        const isSelf = m.id === currentUserId;
        const manage = canManageRow(m);
        return (
          <RowActions
            items={[
              {
                label: "Edit",
                icon: <Pencil className="size-4" />,
                onSelect: () => onEdit(m),
                hidden: !manage && !isSelf,
              },
              {
                label: "Reset password",
                icon: <KeyRound className="size-4" />,
                onSelect: () => onResetPassword(m),
                hidden: !manage || isSelf,
              },
              {
                label: m.isActive ? "Deactivate" : "Activate",
                icon: m.isActive ? <UserX className="size-4" /> : <UserCheck className="size-4" />,
                onSelect: () => onToggleActive(m),
                danger: m.isActive,
                hidden: !manage || isSelf,
              },
            ]}
          />
        );
      },
    },
  ];
}
