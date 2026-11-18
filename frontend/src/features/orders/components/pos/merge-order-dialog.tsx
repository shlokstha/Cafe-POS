import { useState } from "react";
import { EmptyState } from "@/components/feedback/states";
import { Button, Dialog } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { cn } from "@/lib/cn";
import { useActiveOrders } from "../../hooks/use-orders";
import type { OrderDetail } from "../../types/order.types";

interface MergeOrderDialogProps {
  order: OrderDetail | null;
  open: boolean;
  pending?: boolean;
  onClose: () => void;
  onMerge: (sourceOrderId: string) => void;
}

/** Pulls every item of another unpaid open order into this one (e.g. two tables joining). */
export function MergeOrderDialog({ order, open, pending, onClose, onMerge }: MergeOrderDialogProps) {
  const activeOrdersQuery = useActiveOrders();
  const { money } = useFormatters();
  const [sourceOrderId, setSourceOrderId] = useState<string | null>(null);
  const mergeCandidates = (activeOrdersQuery.data ?? []).filter(
    (candidateOrder) => candidateOrder.id !== order?.id && Number(candidateOrder.amountPaid) === 0,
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
          <Button disabled={!sourceOrderId} loading={pending} onClick={() => sourceOrderId && onMerge(sourceOrderId)}>
            Merge
          </Button>
        </>
      }
    >
      {mergeCandidates.length === 0 ? (
        <EmptyState title="No other unpaid open orders" />
      ) : (
        <ul role="radiogroup" aria-label="Order to merge" className="space-y-2">
          {mergeCandidates.map((candidateOrder) => (
            <li key={candidateOrder.id}>
              <button
                type="button"
                role="radio"
                aria-checked={sourceOrderId === candidateOrder.id}
                onClick={() => setSourceOrderId(candidateOrder.id)}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl border-2 px-4 py-3 text-left",
                  sourceOrderId === candidateOrder.id
                    ? "border-brand-600 bg-brand-50"
                    : "border-stone-200 hover:border-stone-300",
                )}
              >
                <span>
                  <span className="font-semibold">{candidateOrder.orderNumber}</span>
                  <span className="ml-2 text-sm text-stone-500">
                    {candidateOrder.table ? `Table ${candidateOrder.table.name}` : (candidateOrder.customerName ?? "Walk-in")} ·{" "}
                    {candidateOrder.itemCount} item(s)
                  </span>
                </span>
                <span className="font-medium tabular-nums">{money(candidateOrder.total)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
