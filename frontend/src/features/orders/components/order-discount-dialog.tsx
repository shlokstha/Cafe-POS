import { useMemo } from "react";
import { toast } from "sonner";
import { ErrorState, PageLoader } from "@/components/feedback/states";
import { Dialog } from "@/components/ui";
import { orderApi } from "../api/order-api";
import { useOrder, useOrderMutation } from "../hooks/use-orders";
import type { DiscountInput } from "../types/order.types";
import { DiscountDialog } from "./pos/discount-dialog";

export function OrderDiscountDialog({
  orderId,
  onClose,
}: {
  orderId: string;
  onClose: () => void;
}) {
  const orderQuery = useOrder(orderId);
  const discountMutation = useOrderMutation((discount: DiscountInput | null) =>
    orderApi.setDiscount(orderId, discount),
  );
  const order = orderQuery.data;
  const discount = useMemo(
    () =>
      order?.discountType && order.discountValue
        ? { type: order.discountType, value: order.discountValue, reason: order.discountReason }
        : null,
    [order],
  );
  const editable =
    order && (order.status === "OPEN" || order.status === "HELD") && Number(order.amountPaid) === 0;

  if (orderQuery.isLoading || orderQuery.error || !editable) {
    return (
      <Dialog open onClose={onClose} title="Order discount" size="sm">
        {orderQuery.isLoading ? (
          <PageLoader />
        ) : orderQuery.error ? (
          <ErrorState error={orderQuery.error} onRetry={() => void orderQuery.refetch()} />
        ) : (
          <p className="text-sm text-stone-600">
            Only open or held orders without recorded payments can be discounted.
          </p>
        )}
      </Dialog>
    );
  }

  return (
    <DiscountDialog
      open
      description={`Order ${order.orderNumber}`}
      value={discount}
      pending={discountMutation.isPending}
      onClose={onClose}
      onApply={(nextDiscount) =>
        discountMutation.mutate(nextDiscount, {
          onSuccess: () => {
            toast.success(nextDiscount ? "Order discount applied" : "Order discount removed");
            onClose();
          },
        })
      }
    />
  );
}
