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

type Filters = { action?: string; entityType?: string; fromDay?: string; toDay?: string };

/** Converts local date inputs to an ISO range (inclusive end of day, browser time). */
function toIsoRange(fromDay?: string, toDay?: string) {
  return {
    from: fromDay ? new Date(`${fromDay}T00:00:00`).toISOString() : undefined,
    to: toDay ? new Date(`${toDay}T23:59:59.999`).toISOString() : undefined,
  };
}

export default function AuditLogsPage() {
  const { timeZone } = useFormatters();
  const list = useListState<Filters>({
    sortBy: "createdAt",
    sortOrder: "desc",
    limit: 20,
    filters: {},
  });
  const { fromDay, toDay, ...rest } = list.params;
  const query = useAuditLogs({ ...rest, ...toIsoRange(fromDay, toDay) });
  const actions = useAuditActions();
  const [viewing, setViewing] = useState<AuditLog | null>(null);

  const columns = useMemo(() => auditLogColumns({ timeZone, onView: setViewing }), [timeZone]);

  return (
    <>
      <PageHeader
        title="Audit logs"
        description="Sensitive actions: sign-ins, price changes, discounts, refunds, cancellations, staff and settings changes."
      />
      <DataTable
        caption="Audit logs"
        columns={columns}
        data={query.data?.items}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        sorting={list.sorting}
        onSortingChange={list.setSorting}
        page={list.page}
        onPageChange={list.setPage}
        limit={list.limit}
        onLimitChange={list.setLimit}
        getRowId={(l) => l.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              placeholder="Search action, record or actor"
            />
            <Select
              aria-label="Action"
              className="w-52"
              value={list.filters.action ?? ""}
              onChange={(e) => list.setFilter("action", e.target.value || undefined)}
            >
              <option value="">All actions</option>
              {actions.data?.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Record type"
              className="w-44"
              value={list.filters.entityType ?? ""}
              onChange={(e) => list.setFilter("entityType", e.target.value || undefined)}
            >
              <option value="">All records</option>
              {AUDIT_ENTITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              aria-label="From date"
              className="w-38"
              value={list.filters.fromDay ?? ""}
              max={list.filters.toDay}
              onChange={(e) => list.setFilter("fromDay", e.target.value || undefined)}
            />
            <Input
              type="date"
              aria-label="To date"
              className="w-38"
              value={list.filters.toDay ?? ""}
              min={list.filters.fromDay}
              onChange={(e) => list.setFilter("toDay", e.target.value || undefined)}
            />
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={<EmptyState title="No audit entries match" />}
      />
      <AuditLogDetailDialog log={viewing} timeZone={timeZone} onClose={() => setViewing(null)} />
    </>
  );
}
