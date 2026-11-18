import type { ColumnDef } from "@tanstack/react-table";
import { Link } from "react-router";
import { RoleBadge } from "@/components/common/status-badges";
import { Button } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import type { AuditLog } from "../types/audit-log.types";

interface AuditLogColumnsOptions {
  timeZone?: string;
  onView: (log: AuditLog) => void;
}

export function auditLogColumns({ timeZone, onView }: AuditLogColumnsOptions): ColumnDef<AuditLog, unknown>[] {
  return [
    {
      id: "createdAt",
      header: "Time",
      enableSorting: true,
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatDateTime(row.original.createdAt, timeZone)}
        </span>
      ),
    },
    {
      id: "actor",
      header: "Actor",
      cell: ({ row }) =>
        row.original.actor ? (
          <div className="flex items-center gap-2">
            <span className="font-medium">{row.original.actor.name}</span>
            <RoleBadge role={row.original.actor.role} />
          </div>
        ) : (
          <span className="text-stone-500">System / unknown</span>
        ),
    },
    {
      id: "action",
      header: "Action",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => (
        <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs text-stone-800">
          {row.original.action}
        </code>
      ),
    },
    {
      id: "entity",
      header: "Record",
      cell: ({ row }) => {
        const { entityType, entityId } = row.original;
        const shortEntityId = entityId ? `${entityId.slice(0, 8)}…` : "";
        return (
          <div className="text-xs">
            <p className="font-medium text-stone-700">{entityType}</p>
            {entityId &&
              (entityType === "Order" ? (
                <Link
                  to={`/orders/${entityId}`}
                  className="text-brand-700 font-mono hover:underline"
                  title={entityId}
                >
                  {shortEntityId}
                </Link>
              ) : (
                <span className="font-mono text-stone-500" title={entityId}>
                  {shortEntityId}
                </span>
              ))}
          </div>
        );
      },
    },
    {
      id: "ipAddress",
      header: "IP",
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.ipAddress ?? "—"}</span>,
    },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onView(row.original)}
            disabled={!row.original.metadata}
          >
            View
          </Button>
        </div>
      ),
    },
  ];
}
