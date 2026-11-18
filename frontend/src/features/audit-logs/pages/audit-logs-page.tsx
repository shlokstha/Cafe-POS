import { useMemo, useState } from "react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Input, Select } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { auditLogColumns } from "../components/audit-log-columns";
import { AuditLogDetailDialog } from "../components/audit-log-detail-dialog";
import { useAuditActions, useAuditLogs } from "../hooks/use-audit-logs";
import { AUDIT_ENTITY_TYPES, type AuditLog } from "../types/audit-log.types";

type AuditLogFilters = { action?: string; entityType?: string; fromDay?: string; toDay?: string };

/** Converts local date inputs to an ISO range (inclusive end of day, browser time). */
function toAuditLogIsoRange(fromDay?: string, toDay?: string) {
  return {
    from: fromDay ? new Date(`${fromDay}T00:00:00`).toISOString() : undefined,
    to: toDay ? new Date(`${toDay}T23:59:59.999`).toISOString() : undefined,
  };
}

export default function AuditLogsPage() {
  const { timeZone } = useFormatters();
  const auditLogListState = useListState<AuditLogFilters>({
    sortBy: "createdAt",
    sortOrder: "desc",
    limit: 20,
    filters: {},
  });
  const { fromDay, toDay, ...auditLogQueryParams } = auditLogListState.params;
  const auditLogsQuery = useAuditLogs({ ...auditLogQueryParams, ...toAuditLogIsoRange(fromDay, toDay) });
  const auditActionsQuery = useAuditActions();
  const [viewedAuditLog, setViewedAuditLog] = useState<AuditLog | null>(null);

  const columns = useMemo(() => auditLogColumns({ timeZone, onView: setViewedAuditLog }), [timeZone]);

  return (
    <>
      <PageHeader
        title="Audit logs"
        description="Sensitive actions: sign-ins, price changes, discounts, refunds, cancellations, staff and settings changes."
      />
      <DataTable
        caption="Audit logs"
        columns={columns}
        data={auditLogsQuery.data?.items}
        meta={auditLogsQuery.data?.meta}
        isLoading={auditLogsQuery.isLoading}
        isFetching={auditLogsQuery.isFetching}
        error={auditLogsQuery.error}
        onRetry={() => void auditLogsQuery.refetch()}
        sorting={auditLogListState.sorting}
        onSortingChange={auditLogListState.setSorting}
        page={auditLogListState.page}
        onPageChange={auditLogListState.setPage}
        limit={auditLogListState.limit}
        onLimitChange={auditLogListState.setLimit}
        getRowId={(auditLog) => auditLog.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={auditLogListState.search}
              onChange={auditLogListState.setSearch}
              placeholder="Search action, record or actor"
            />
            <Select
              aria-label="Action"
              className="w-52"
              value={auditLogListState.filters.action ?? ""}
              onChange={(event) => auditLogListState.setFilter("action", event.target.value || undefined)}
            >
              <option value="">All actions</option>
              {auditActionsQuery.data?.map((auditAction) => (
                <option key={auditAction} value={auditAction}>
                  {auditAction}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Record type"
              className="w-44"
              value={auditLogListState.filters.entityType ?? ""}
              onChange={(event) => auditLogListState.setFilter("entityType", event.target.value || undefined)}
            >
              <option value="">All records</option>
              {AUDIT_ENTITY_TYPES.map((entityType) => (
                <option key={entityType} value={entityType}>
                  {entityType}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              aria-label="From date"
              className="w-38"
              value={auditLogListState.filters.fromDay ?? ""}
              max={auditLogListState.filters.toDay}
              onChange={(event) => auditLogListState.setFilter("fromDay", event.target.value || undefined)}
            />
            <Input
              type="date"
              aria-label="To date"
              className="w-38"
              value={auditLogListState.filters.toDay ?? ""}
              min={auditLogListState.filters.fromDay}
              onChange={(event) => auditLogListState.setFilter("toDay", event.target.value || undefined)}
            />
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={<EmptyState title="No audit entries match" />}
      />
      <AuditLogDetailDialog log={viewedAuditLog} timeZone={timeZone} onClose={() => setViewedAuditLog(null)} />
    </>
  );
}
