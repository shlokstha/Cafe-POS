import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { TableSeatingGrid, useTableOccupancy, type RestaurantTable } from "@/features/tables";

interface TableSeatingPanelProps {
  selectedId: string | null;
  onSelect: (table: RestaurantTable) => void;
}

/** Live table map inside the POS: free tables start an order, occupied ones open theirs. */
export function TableSeatingPanel({ selectedId, onSelect }: TableSeatingPanelProps) {
  const tableOccupancyQuery = useTableOccupancy({ poll: true });

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-brand-700 mb-1 text-[10px] font-semibold tracking-[0.18em] uppercase">
            The floor
          </p>
          <h2 className="cafe-display text-3xl text-stone-900">A seat for every story.</h2>
        </div>
        {tableOccupancyQuery.data && (
          <div className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm text-stone-600">
            <span className="text-brand-700 font-semibold">
              {tableOccupancyQuery.data.filter((table) => !table.isOccupied).length}
            </span>
            {" / "}
            {tableOccupancyQuery.data.length} tables available
          </div>
        )}
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-stone-600">
        <p>Tap a free table to start an order, or an occupied table to open its order.</p>
        <div className="flex gap-3 text-xs">
          <span className="flex items-center gap-1.5">
            <span className="border-brand-200 size-3 rounded border bg-white" aria-hidden />
            Free
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded border-2 border-amber-300 bg-amber-50" aria-hidden />
            Occupied
          </span>
        </div>
      </div>
      {tableOccupancyQuery.isLoading ? (
        <PageLoader />
      ) : tableOccupancyQuery.error ? (
        <ErrorState
          error={tableOccupancyQuery.error}
          onRetry={() => void tableOccupancyQuery.refetch()}
        />
      ) : !tableOccupancyQuery.data?.length ? (
        <EmptyState
          title="No tables configured"
          description="Add tables under Business → Tables."
        />
      ) : (
        <TableSeatingGrid
          tables={tableOccupancyQuery.data}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      )}
    </div>
  );
}
