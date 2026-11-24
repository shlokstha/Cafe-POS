import type { OrderDetail } from "../types/order.types";

export function canSendKitchenOrder(order: OrderDetail) {
  return (
    ["OPEN", "HELD", "COMPLETED"].includes(order.status) && pendingKitchenItems(order).length > 0
  );
}

export function pendingKitchenItems(order: OrderDetail) {
  return order.items
    .map((item) => ({ ...item, quantity: item.quantity - (item.kitchenQuantity ?? 0) }))
    .filter((item) => item.quantity > 0);
}
