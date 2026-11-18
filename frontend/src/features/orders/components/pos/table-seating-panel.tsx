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
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-stone-600">
        <p>Tap a free table to start an order, or an occupied table to open its order.</p>
        <div className="flex gap-3 text-xs">
          <span className="flex items-center gap-1.5">
            <span
              className="size-3 rounded border-2 border-emerald-200 bg-emerald-50"
              aria-hidden
            />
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
        <ErrorState error={tableOccupancyQuery.error} onRetry={() => void tableOccupancyQuery.refetch()} />
      ) : !tableOccupancyQuery.data?.length ? (
        <EmptyState
          title="No tables configured"
          description="Add tables under Business → Tables."
        />
      ) : (
        <TableSeatingGrid tables={tableOccupancyQuery.data} selectedId={selectedId} onSelect={onSelect} />
      )}
    </div>
  );
}
