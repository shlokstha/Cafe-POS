import { useState } from "react";
import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { FormField } from "@/components/forms";
import { Button, Dialog, Input } from "@/components/ui";
import { TableSeatingGrid, useTableOccupancy, type RestaurantTable } from "@/features/tables";

interface TablePickerDialogProps {
  open: boolean;
  selectedId: string | null;
  guestCount: number | null;
  onClose: () => void;
  /** Free table chosen for a new order. */
  onSelectFree: (table: RestaurantTable, guestCount: number | null) => void;
  /** Occupied table tapped — open its order. */
  onOpenOrder?: (orderId: string) => void;
  /** Only free tables are selectable (e.g. moving an order). */
  freeOnly?: boolean;
  title?: string;
}

export function TablePickerDialog({
  open,
  selectedId,
  guestCount,
  onClose,
  onSelectFree,
  onOpenOrder,
  freeOnly,
  title = "Choose a table",
}: TablePickerDialogProps) {
  const tableOccupancyQuery = useTableOccupancy({ poll: open });
  const [guestCountInput, setGuestCountInput] = useState<string>(guestCount ? String(guestCount) : "");

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      size="xl"
      description="Green tables are free. Tap an occupied table to open its order."
    >
      <div className="mb-4 max-w-40">
        <FormField label="Guests">
          <Input
            type="number"
            min={1}
            inputMode="numeric"
            value={guestCountInput}
            onChange={(event) => setGuestCountInput(event.target.value)}
            placeholder="Optional"
          />
        </FormField>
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
        <TableSeatingGrid
          tables={tableOccupancyQuery.data}
          selectedId={selectedId}
          isDisabled={(table) => Boolean(freeOnly && table.isOccupied)}
          onSelect={(table) => {
            if (table.isOccupied && table.activeOrder) {
              if (onOpenOrder) {
                onOpenOrder(table.activeOrder.id);
                onClose();
              }
              return;
            }
            const parsedGuestCount = Number(guestCountInput);
            onSelectFree(table, Number.isInteger(parsedGuestCount) && parsedGuestCount > 0 ? parsedGuestCount : null);
            onClose();
          }}
        />
      )}
      <div className="mt-4 flex justify-end">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
    </Dialog>
  );
}
