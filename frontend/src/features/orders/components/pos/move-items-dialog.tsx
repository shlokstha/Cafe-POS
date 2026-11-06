import { useEffect, useState } from "react";
import { EmptyState } from "@/components/feedback/states";
import { FormField } from "@/components/forms";
import { Button, Dialog, Select } from "@/components/ui";
import { useActiveOrders } from "../../hooks/use-orders";
import type { OrderDetail } from "../../types/order.types";

interface Props {
  order: OrderDetail | null;
  open: boolean;
  pending?: boolean;
  onClose: () => void;
  onMove: (targetOrderId: string, items: { itemId: string; quantity: number }[]) => void;
}

/** Splits a bill by moving whole items or part of a quantity to another open order. */
export function MoveItemsDialog({ order, open, pending, onClose, onMove }: Props) {
  const active = useActiveOrders();
  const [target, setTarget] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});

  useEffect(() => {
    if (open) {
      setTarget("");
      setQty({});
    }
  }, [open]);

  if (!order) return null;
  const targets = (active.data ?? []).filter(
    (o) => o.id !== order.id && Number(o.amountPaid) === 0,
  );
  const moves = Object.entries(qty)
    .filter(([, q]) => q > 0)
    .map(([itemId, quantity]) => ({ itemId, quantity }));
  const movesAll = order.items.every((i) => (qty[i.id] ?? 0) >= i.quantity);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Move items to another order"
      description="Use this to split a bill or move dishes to another table's order."
      size="lg"
      dismissible={!pending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            disabled={!target || !moves.length || movesAll}
            loading={pending}
            onClick={() => onMove(target, moves)}
          >
            Move {moves.reduce((s, m) => s + m.quantity, 0)} item(s)
          </Button>
        </>
      }
    >
      {targets.length === 0 ? (
        <EmptyState
          title="No other unpaid open orders"
          description="Create the other order first (e.g. seat the second table), then move items."
        />
      ) : (
        <div className="space-y-4">
          <FormField label="Target order" required>
            <Select value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Choose an order…</option>
              {targets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber} —{" "}
                  {o.table ? `Table ${o.table.name}` : (o.customerName ?? "Walk-in")}
                </option>
              ))}
            </Select>
          </FormField>
          <table className="w-full text-sm">
            <caption className="sr-only">Items to move</caption>
            <thead className="text-left text-xs text-stone-500 uppercase">
              <tr>
                <th scope="col" className="py-2">
                  Item
                </th>
                <th scope="col" className="py-2 text-right">
                  Ordered
                </th>
                <th scope="col" className="py-2 text-right">
                  Move
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {order.items.map((i) => (
                <tr key={i.id}>
                  <td className="py-2">
                    {i.productName}
                    {i.variantName && <span className="text-stone-500"> · {i.variantName}</span>}
                  </td>
                  <td className="py-2 text-right tabular-nums">{i.quantity}</td>
                  <td className="py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      max={i.quantity}
                      aria-label={`Quantity of ${i.productName} to move`}
                      value={qty[i.id] ?? 0}
                      onChange={(e) =>
                        setQty({
                          ...qty,
                          [i.id]: Math.max(0, Math.min(i.quantity, Number(e.target.value) || 0)),
                        })
                      }
                      className="h-9 w-20 rounded-lg border border-stone-300 px-2 text-right"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {movesAll && (
            <p className="text-sm text-amber-700">To move everything, merge the orders instead.</p>
          )}
        </div>
      )}
    </Dialog>
  );
}
