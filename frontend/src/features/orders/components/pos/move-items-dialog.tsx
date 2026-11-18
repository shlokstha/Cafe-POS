import { useEffect, useState } from "react";
import { EmptyState } from "@/components/feedback/states";
import { FormField } from "@/components/forms";
import { Button, Dialog, Select } from "@/components/ui";
import { useActiveOrders } from "../../hooks/use-orders";
import type { OrderDetail } from "../../types/order.types";

interface MoveItemsDialogProps {
  order: OrderDetail | null;
  open: boolean;
  pending?: boolean;
  onClose: () => void;
  onMove: (targetOrderId: string, items: { itemId: string; quantity: number }[]) => void;
}

/** Splits a bill by moving whole items or part of a quantity to another open order. */
export function MoveItemsDialog({ order, open, pending, onClose, onMove }: MoveItemsDialogProps) {
  const activeOrdersQuery = useActiveOrders();
  const [targetOrderId, setTargetOrderId] = useState("");
  const [quantitiesByItemId, setQuantitiesByItemId] = useState<Record<string, number>>({});

  useEffect(() => {
    if (open) {
      setTargetOrderId("");
      setQuantitiesByItemId({});
    }
  }, [open]);

  if (!order) return null;
  const targetOrders = (activeOrdersQuery.data ?? []).filter(
    (targetOrder) => targetOrder.id !== order.id && Number(targetOrder.amountPaid) === 0,
  );
  const itemsToMove = Object.entries(quantitiesByItemId)
    .filter(([, quantity]) => quantity > 0)
    .map(([itemId, quantity]) => ({ itemId, quantity }));
  const isMovingAllItems = order.items.every((orderItem) => (quantitiesByItemId[orderItem.id] ?? 0) >= orderItem.quantity);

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
            disabled={!targetOrderId || !itemsToMove.length || isMovingAllItems}
            loading={pending}
            onClick={() => onMove(targetOrderId, itemsToMove)}
          >
            Move {itemsToMove.reduce((totalQuantity, itemToMove) => totalQuantity + itemToMove.quantity, 0)} item(s)
          </Button>
        </>
      }
    >
      {targetOrders.length === 0 ? (
        <EmptyState
          title="No other unpaid open orders"
          description="Create the other order first (e.g. seat the second table), then move items."
        />
      ) : (
        <div className="space-y-4">
          <FormField label="Target order" required>
            <Select value={targetOrderId} onChange={(event) => setTargetOrderId(event.target.value)}>
              <option value="">Choose an order…</option>
              {targetOrders.map((targetOrder) => (
                <option key={targetOrder.id} value={targetOrder.id}>
                  {targetOrder.orderNumber} —{" "}
                  {targetOrder.table ? `Table ${targetOrder.table.name}` : (targetOrder.customerName ?? "Walk-in")}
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
              {order.items.map((orderItem) => (
                <tr key={orderItem.id}>
                  <td className="py-2">
                    {orderItem.productName}
                    {orderItem.variantName && <span className="text-stone-500"> · {orderItem.variantName}</span>}
                  </td>
                  <td className="py-2 text-right tabular-nums">{orderItem.quantity}</td>
                  <td className="py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      max={orderItem.quantity}
                      aria-label={`Quantity of ${orderItem.productName} to move`}
                      value={quantitiesByItemId[orderItem.id] ?? 0}
                      onChange={(event) =>
                        setQuantitiesByItemId({
                          ...quantitiesByItemId,
                          [orderItem.id]: Math.max(0, Math.min(orderItem.quantity, Number(event.target.value) || 0)),
                        })
                      }
                      className="h-9 w-20 rounded-lg border border-stone-300 px-2 text-right"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {isMovingAllItems && (
            <p className="text-sm text-amber-700">To move everything, merge the orders instead.</p>
          )}
        </div>
      )}
    </Dialog>
  );
}
