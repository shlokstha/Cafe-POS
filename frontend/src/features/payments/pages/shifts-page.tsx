import { useMemo, useState } from "react";
import { Clock, LockKeyhole, PlayCircle } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Card, CardBody, CardHeader, Dialog, Select, Skeleton } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { CloseShiftDialog } from "../components/close-shift-dialog";
import { OpenShiftDialog } from "../components/open-shift-dialog";
import { shiftColumns } from "../components/shift-columns";
import { ShiftSummaryView } from "../components/shift-summary-view";
import { useCurrentShift, useShiftSummary, useShifts } from "../hooks/use-payments";
import { useStaffOptions } from "@/features/staff";
import type { Shift, ShiftSummary } from "../types/payment.types";

interface Filters extends Record<string, unknown> {
  status?: "OPEN" | "CLOSED";
  userId?: string;
}

export default function ShiftsPage() {
  const { can } = useAuth();
  const { money, timeZone } = useFormatters();
  const canSeeAll = can("shifts:read_all");
  const current = useCurrentShift();
  const list = useListState<Filters>({ sortBy: "openedAt", sortOrder: "desc" });
  const shifts = useShifts(list.params);
  const staff = useStaffOptions(canSeeAll && can("staff:read"));

  const [opening, setOpening] = useState(false);
  const [closing, setClosing] = useState<ShiftSummary | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const viewing = useShiftSummary(viewingId);

  const columns = useMemo(() => shiftColumns({ money, timeZone }), [money, timeZone]);

  return (
    <>
      <PageHeader
        title="Shifts"
        description="Open a cash drawer shift before taking cash; close it with a counted total to reconcile."
      />

      <Card className="mb-6">
        <CardHeader
          title="My shift"
          action={
            current.data ? (
              <Button variant="secondary" onClick={() => setClosing(current.data ?? null)}>
                <LockKeyhole className="size-4" />
                Close shift
              </Button>
            ) : (
              !current.isLoading && (
                <Button onClick={() => setOpening(true)}>
                  <PlayCircle className="size-4" />
                  Open shift
                </Button>
              )
            )
          }
        />
        <CardBody>
          {current.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : current.error ? (
            <ErrorState error={current.error} onRetry={() => void current.refetch()} />
          ) : current.data ? (
            <ShiftSummaryView summary={current.data} />
          ) : (
            <EmptyState
              icon={<Clock className="size-6" />}
              title="No open shift"
              description="Cash payments and cash refunds require an open shift."
              className="py-6"
            />
          )}
        </CardBody>
      </Card>

      <h2 className="mb-3 text-lg font-semibold">
        {canSeeAll ? "Shift history" : "My shift history"}
      </h2>
      <DataTable
        caption="Shift history"
        columns={columns}
        data={shifts.data?.items}
        meta={shifts.data?.meta}
        isLoading={shifts.isLoading}
        isFetching={shifts.isFetching}
        error={shifts.error}
        onRetry={() => void shifts.refetch()}
        sorting={list.sorting}
        onSortingChange={list.setSorting}
        page={list.page}
        onPageChange={list.setPage}
        limit={list.limit}
        onLimitChange={list.setLimit}
        getRowId={(s) => s.id}
        onRowClick={(s: Shift) => setViewingId(s.id)}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            {canSeeAll && (
              <SearchInput
                value={list.search}
                onChange={list.setSearch}
                placeholder="Search cashier"
              />
            )}
            <Select
              aria-label="Status"
              className="w-36"
              value={list.filters.status ?? ""}
              onChange={(e) =>
                list.setFilter("status", (e.target.value || undefined) as Filters["status"])
              }
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
            </Select>
            {staff.data && (
              <Select
                aria-label="Cashier"
                className="w-44"
                value={list.filters.userId ?? ""}
                onChange={(e) => list.setFilter("userId", e.target.value || undefined)}
              >
                <option value="">All staff</option>
                {staff.data.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            )}
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={<EmptyState title="No shifts yet" />}
      />

      <OpenShiftDialog open={opening} onClose={() => setOpening(false)} />
      <CloseShiftDialog summary={closing} onClose={() => setClosing(null)} />
      <Dialog
        open={Boolean(viewingId)}
        onClose={() => setViewingId(null)}
        title="Shift summary"
        size="lg"
      >
        {viewing.isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : viewing.error ? (
          <ErrorState error={viewing.error} onRetry={() => void viewing.refetch()} />
        ) : viewing.data ? (
          <ShiftSummaryView summary={viewing.data} />
        ) : null}
      </Dialog>
    </>
  );
}
