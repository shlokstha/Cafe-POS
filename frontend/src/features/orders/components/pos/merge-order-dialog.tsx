import { useState } from "react";
import { EmptyState } from "@/components/feedback/states";
import { Button, Dialog } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { cn } from "@/lib/cn";
import { useActiveOrders } from "../../hooks/use-orders";
import type { OrderDetail } from "../../types/order.types";

interface Props {
  order: OrderDetail | null;
  open: boolean;
  pending?: boolean;
  onClose: () => void;
  onMerge: (sourceOrderId: string) => void;
}

/** Pulls every item of another unpaid open order into this one (e.g. two tables joining). */
export function MergeOrderDialog({ order, open, pending, onClose, onMerge }: Props) {
  const active = useActiveOrders();
  const { money } = useFormatters();
  const [source, setSource] = useState<string | null>(null);
  const candidates = (active.data ?? []).filter(
    (o) => o.id !== order?.id && Number(o.amountPaid) === 0,
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Merge another order into this one"
      description="All items move here; the other order is closed as merged and its table is released."
      dismissible={!pending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button disabled={!source} loading={pending} onClick={() => source && onMerge(source)}>
            Merge
          </Button>
        </>
      }
    >
      {candidates.length === 0 ? (
        <EmptyState title="No other unpaid open orders" />
      ) : (
        <ul role="radiogroup" aria-label="Order to merge" className="space-y-2">
          {candidates.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                role="radio"
                aria-checked={source === o.id}
                onClick={() => setSource(o.id)}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl border-2 px-4 py-3 text-left",
                  source === o.id
                    ? "border-brand-600 bg-brand-50"
                    : "border-stone-200 hover:border-stone-300",
                )}
              >
                <span>
                  <span className="font-semibold">{o.orderNumber}</span>
                  <span className="ml-2 text-sm text-stone-500">
                    {o.table ? `Table ${o.table.name}` : (o.customerName ?? "Walk-in")} ·{" "}
                    {o.itemCount} item(s)
                  </span>
                </span>
                <span className="font-medium tabular-nums">{money(o.total)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
