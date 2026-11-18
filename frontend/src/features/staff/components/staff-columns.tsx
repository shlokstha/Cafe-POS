import type { ColumnDef } from "@tanstack/react-table";
import { KeyRound, Pencil, UserCheck, UserX } from "lucide-react";
import { ActiveBadge, RoleBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { Badge } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import type { StaffMember } from "../types/staff.types";

interface StaffColumnsOptions {
  /** Whether the current user may manage this row (role rules); self-edits limited separately. */
  canManageRow: (staffMember: StaffMember) => boolean;
  currentUserId?: string;
  timeZone?: string;
  onEdit: (staffMember: StaffMember) => void;
  onResetPassword: (staffMember: StaffMember) => void;
  onToggleActive: (staffMember: StaffMember) => void;
}

export function staffColumns({
  canManageRow,
  currentUserId,
  timeZone,
  onEdit,
  onResetPassword,
  onToggleActive,
}: StaffColumnsOptions): ColumnDef<StaffMember, unknown>[] {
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
        const staffMember = row.original;
        const isSelf = staffMember.id === currentUserId;
        const canManageStaffMember = canManageRow(staffMember);
        return (
          <RowActions
            items={[
              {
                label: "Edit",
                icon: <Pencil className="size-4" />,
                onSelect: () => onEdit(staffMember),
                hidden: !canManageStaffMember && !isSelf,
              },
              {
                label: "Reset password",
                icon: <KeyRound className="size-4" />,
                onSelect: () => onResetPassword(staffMember),
                hidden: !canManageStaffMember || isSelf,
              },
              {
                label: staffMember.isActive ? "Deactivate" : "Activate",
                icon: staffMember.isActive ? <UserX className="size-4" /> : <UserCheck className="size-4" />,
                onSelect: () => onToggleActive(staffMember),
                danger: staffMember.isActive,
                hidden: !canManageStaffMember || isSelf,
              },
            ]}
          />
        );
      },
    },
  ];
}
