import { Dialog } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import type { AuditLog } from "../types/audit-log.types";

export function AuditLogDetailDialog({
  log,
  timeZone,
  onClose,
}: {
  log: AuditLog | null;
  timeZone?: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={Boolean(log)}
      onClose={onClose}
      title={log?.action ?? "Audit entry"}
      description={
        log
          ? `${formatDateTime(log.createdAt, timeZone)} · ${log.actor?.name ?? "System / unknown"}`
          : undefined
      }
      size="lg"
    >
      {log && (
        <div className="space-y-3 text-sm">
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-xs text-stone-500">Record type</dt>
              <dd className="font-medium">{log.entityType}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Record id</dt>
              <dd className="font-mono text-xs break-all">{log.entityId ?? "—"}</dd>
            </div>
          </dl>
          <div>
            <p className="mb-1 text-xs text-stone-500">Details</p>
            <pre className="max-h-96 overflow-auto rounded-lg bg-stone-900 p-4 font-mono text-xs leading-relaxed text-stone-100">
              {JSON.stringify(log.metadata ?? {}, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </Dialog>
  );
}
