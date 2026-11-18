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

interface ShiftFilters extends Record<string, unknown> {
  status?: "OPEN" | "CLOSED";
  userId?: string;
}

export default function ShiftsPage() {
  const { can } = useAuth();
  const { money, timeZone } = useFormatters();
  const canSeeAll = can("shifts:read_all");
  const currentShiftQuery = useCurrentShift();
  const shiftListState = useListState<ShiftFilters>({ sortBy: "openedAt", sortOrder: "desc" });
  const shiftsQuery = useShifts(shiftListState.params);
  const staffOptionsQuery = useStaffOptions(canSeeAll && can("staff:read"));

  const [isOpenShiftDialogOpen, setOpenShiftDialogOpen] = useState(false);
  const [shiftToClose, setShiftToClose] = useState<ShiftSummary | null>(null);
  const [viewedShiftId, setViewedShiftId] = useState<string | null>(null);
  const shiftSummaryQuery = useShiftSummary(viewedShiftId);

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
            currentShiftQuery.data ? (
              <Button variant="secondary" onClick={() => setShiftToClose(currentShiftQuery.data ?? null)}>
                <LockKeyhole className="size-4" />
                Close shift
              </Button>
            ) : (
              !currentShiftQuery.isLoading && (
                <Button onClick={() => setOpenShiftDialogOpen(true)}>
                  <PlayCircle className="size-4" />
                  Open shift
                </Button>
              )
            )
          }
        />
        <CardBody>
          {currentShiftQuery.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : currentShiftQuery.error ? (
            <ErrorState error={currentShiftQuery.error} onRetry={() => void currentShiftQuery.refetch()} />
          ) : currentShiftQuery.data ? (
            <ShiftSummaryView summary={currentShiftQuery.data} />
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
        data={shiftsQuery.data?.items}
        meta={shiftsQuery.data?.meta}
        isLoading={shiftsQuery.isLoading}
        isFetching={shiftsQuery.isFetching}
        error={shiftsQuery.error}
        onRetry={() => void shiftsQuery.refetch()}
        sorting={shiftListState.sorting}
        onSortingChange={shiftListState.setSorting}
        page={shiftListState.page}
        onPageChange={shiftListState.setPage}
        limit={shiftListState.limit}
        onLimitChange={shiftListState.setLimit}
        getRowId={(shift) => shift.id}
        onRowClick={(shift: Shift) => setViewedShiftId(shift.id)}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            {canSeeAll && (
              <SearchInput
                value={shiftListState.search}
                onChange={shiftListState.setSearch}
                placeholder="Search cashier"
              />
            )}
            <Select
              aria-label="Status"
              className="w-36"
              value={shiftListState.filters.status ?? ""}
              onChange={(event) =>
                shiftListState.setFilter("status", (event.target.value || undefined) as ShiftFilters["status"])
              }
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
            </Select>
            {staffOptionsQuery.data && (
              <Select
                aria-label="Cashier"
                className="w-44"
                value={shiftListState.filters.userId ?? ""}
                onChange={(event) => shiftListState.setFilter("userId", event.target.value || undefined)}
              >
                <option value="">All staff</option>
                {staffOptionsQuery.data.map((staffOption) => (
                  <option key={staffOption.id} value={staffOption.id}>
                    {staffOption.name}
                  </option>
                ))}
              </Select>
            )}
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={<EmptyState title="No shifts yet" />}
      />

      <OpenShiftDialog open={isOpenShiftDialogOpen} onClose={() => setOpenShiftDialogOpen(false)} />
      <CloseShiftDialog summary={shiftToClose} onClose={() => setShiftToClose(null)} />
      <Dialog
        open={Boolean(viewedShiftId)}
        onClose={() => setViewedShiftId(null)}
        title="Shift summary"
        size="lg"
      >
        {shiftSummaryQuery.isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : shiftSummaryQuery.error ? (
          <ErrorState error={shiftSummaryQuery.error} onRetry={() => void shiftSummaryQuery.refetch()} />
        ) : shiftSummaryQuery.data ? (
          <ShiftSummaryView summary={shiftSummaryQuery.data} />
        ) : null}
      </Dialog>
    </>
  );
}
