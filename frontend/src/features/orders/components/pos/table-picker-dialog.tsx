import { useState } from "react";
import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { FormField } from "@/components/forms";
import { Button, Dialog, Input } from "@/components/ui";
import { FloorGrid, useFloor, type RestaurantTable } from "@/features/tables";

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
  const floor = useFloor({ poll: open });
  const [guests, setGuests] = useState<string>(guestCount ? String(guestCount) : "");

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
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            placeholder="Optional"
          />
        </FormField>
      </div>
      {floor.isLoading ? (
        <PageLoader />
      ) : floor.error ? (
        <ErrorState error={floor.error} onRetry={() => void floor.refetch()} />
      ) : !floor.data?.length ? (
        <EmptyState
          title="No tables configured"
          description="Add tables under Business → Tables."
        />
      ) : (
        <FloorGrid
          tables={floor.data}
          selectedId={selectedId}
          isDisabled={(t) => Boolean(freeOnly && t.isOccupied)}
          onSelect={(t) => {
            if (t.isOccupied && t.activeOrder) {
              if (onOpenOrder) {
                onOpenOrder(t.activeOrder.id);
                onClose();
              }
              return;
            }
            const n = Number(guests);
            onSelectFree(t, Number.isInteger(n) && n > 0 ? n : null);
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
