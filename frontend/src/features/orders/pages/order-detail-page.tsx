import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, Printer, RotateCcw, ShoppingCart, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  OrderStatusBadge,
  OrderTypeBadge,
  PaymentMethodBadge,
  PaymentStatusBadge,
} from "@/components/common/status-badges";
import { ErrorState, PageLoader } from "@/components/feedback/states";
import { Badge, Button, Card, CardBody, CardHeader } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { RefundDialog, type RefundablePayment } from "@/features/payments";
import { useFormatters } from "@/features/settings";
import { ORDER_STATUS_LABEL, ORDER_TYPE_LABEL, formatDateTime } from "@/lib/format";
import { orderApi } from "../api/order-api";
import { CancelOrderDialog } from "../components/pos/cancel-order-dialog";
import { ReceiptDialog } from "../components/receipt-dialog";
import { KitchenOrderDialog } from "../components/kitchen-order-dialog";
import { useOrder, useOrderMutation } from "../hooks/use-orders";
import type { OrderDetail } from "../types/order.types";

export default function OrderDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const { money, timeZone, settings } = useFormatters();
  const orderQuery = useOrder(id);
  const cancelOrderMutation = useOrderMutation((mutationInput: { id: string; reason: string }) =>
    orderApi.cancel(mutationInput.id, mutationInput.reason),
  );
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [kitchenOrderId, setKitchenOrderId] = useState<string | null>(null);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [paymentToRefund, setPaymentToRefund] = useState<RefundablePayment | null>(null);

  if (orderQuery.isLoading) return <PageLoader />;
  if (orderQuery.error || !orderQuery.data)
    return <ErrorState error={orderQuery.error} onRetry={() => void orderQuery.refetch()} />;
  const order = orderQuery.data;
  const isOrderActive = order.status === "OPEN" || order.status === "HELD";
  const netPaid = Number(order.amountPaid) - Number(order.amountRefunded);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/orders"
            className="mb-2 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900"
          >
            <ArrowLeft className="size-4" />
            Orders
          </Link>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">
            {order.orderNumber}
            <OrderTypeBadge type={order.type} />
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Created {formatDateTime(order.createdAt, timeZone)} by {order.createdBy.name}
            {order.completedAt && ` · Completed ${formatDateTime(order.completedAt, timeZone)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("orders:create") && (
            <Button variant="outline" onClick={() => setKitchenOrderId(order.id)}>
              <Printer className="size-4" />
              Kitchen orders
            </Button>
          )}
          {isOrderActive && can("orders:create") && (
            <Button onClick={() => navigate(`/pos?order=${order.id}`)}>
              <ShoppingCart className="size-4" />
              Open in POS
            </Button>
          )}
          <Button variant="outline" onClick={() => setIsReceiptOpen(true)}>
            <Printer className="size-4" />
            {order.receiptPrintCount > 0
              ? "Reprint receipt"
              : isOrderActive
                ? "Print bill"
                : "Print receipt"}
          </Button>
          {isOrderActive && can("orders:cancel") && (
            <Button
              variant="outline"
              className="text-red-600"
              disabled={netPaid > 0}
              title={netPaid > 0 ? "Refund payments first" : undefined}
              onClick={() => setIsCancelDialogOpen(true)}
            >
              <XCircle className="size-4" />
              Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <OrderItemsCard order={order} money={money} />
          <OrderPaymentsCard
            order={order}
            money={money}
            timeZone={timeZone}
            canRefund={can("payments:refund")}
            onRefund={(payment) =>
              setPaymentToRefund({ ...payment, orderNumber: order.orderNumber })
            }
          />
        </div>
        <div className="space-y-6">
          <OrderTotalsCard order={order} money={money} taxName={settings?.taxName ?? "Tax"} />
          <OrderDetailsCard order={order} />
          <OrderTimelineCard order={order} timeZone={timeZone} />
        </div>
      </div>

      <ReceiptDialog
        orderId={isReceiptOpen ? order.id : null}
        onClose={() => setIsReceiptOpen(false)}
      />
      <KitchenOrderDialog orderId={kitchenOrderId} onClose={() => setKitchenOrderId(null)} />
      <RefundDialog payment={paymentToRefund} onClose={() => setPaymentToRefund(null)} />
      <CancelOrderDialog
        open={isCancelDialogOpen}
        orderNumber={order.orderNumber}
        pending={cancelOrderMutation.isPending}
        onClose={() => setIsCancelDialogOpen(false)}
        onConfirm={(reason) =>
          cancelOrderMutation.mutate(
            { id: order.id, reason },
            {
              onSuccess: () => {
                toast.success("Order cancelled");
                setIsCancelDialogOpen(false);
              },
            },
          )
        }
      />
    </>
  );
}

type MoneyFormatter = (amount: string | number | null | undefined) => string;

function OrderItemsCard({ order, money }: { order: OrderDetail; money: MoneyFormatter }) {
  return (
    <Card>
      <CardHeader
        title="Items"
        description="Names and prices are stored as they were when ordered."
      />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Order items</caption>
          <thead className="bg-stone-50 text-left text-xs text-stone-500 uppercase">
            <tr>
              <th scope="col" className="px-5 py-2">
                Item
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Qty
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Unit
              </th>
              <th scope="col" className="px-5 py-2 text-right">
                Total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {order.items.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-6 text-center text-stone-500">
                  No items{order.status === "MERGED" ? " — merged into another order" : ""}
                </td>
              </tr>
            )}
            {order.items.map((orderItem) => (
              <tr key={orderItem.id} className="align-top">
                <td className="px-5 py-3">
                  <p className="font-medium">
                    {orderItem.productName}
                    {orderItem.variantName && (
                      <span className="text-stone-500"> · {orderItem.variantName}</span>
                    )}
                  </p>
                  {orderItem.addons.map((addon) => (
                    <p key={addon.id} className="text-xs text-stone-500">
                      + {addon.addonName}{" "}
                      <span className="text-stone-400">({addon.groupName})</span>{" "}
                      {Number(addon.price) > 0 && money(addon.price)}
                    </p>
                  ))}
                  {orderItem.notes && (
                    <p className="text-xs text-amber-700 italic">“{orderItem.notes}”</p>
                  )}
                  {!orderItem.isTaxable && <Badge className="mt-1">Tax exempt</Badge>}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{orderItem.quantity}</td>
                <td className="px-3 py-3 text-right tabular-nums">{money(orderItem.unitPrice)}</td>
                <td className="px-5 py-3 text-right font-medium tabular-nums">
                  {money(orderItem.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function OrderTotalsCard({
  order,
  money,
  taxName,
}: {
  order: OrderDetail;
  money: MoneyFormatter;
  taxName: string;
}) {
  const rows: [string, string, string?][] = [
    ["Subtotal", money(order.subtotal)],
    ...(Number(order.discountAmount) > 0
      ? [
          [
            `Discount${order.discountType === "PERCENTAGE" ? ` (${Number(order.discountValue)}%)` : ""}`,
            `− ${money(order.discountAmount)}`,
            order.discountReason ?? undefined,
          ] as [string, string, string?],
        ]
      : []),
    ...(Number(order.serviceChargeAmount) > 0
      ? [
          [
            `Service charge (${Number(order.serviceChargeRate)}%)`,
            money(order.serviceChargeAmount),
          ] as [string, string],
        ]
      : []),
    ...(Number(order.taxAmount) > 0
      ? [[`${taxName} (${Number(order.taxRate)}%)`, money(order.taxAmount)] as [string, string]]
      : []),
    ...(Number(order.deliveryFee) > 0
      ? [["Delivery fee", money(order.deliveryFee)] as [string, string]]
      : []),
  ];
  return (
    <Card>
      <CardHeader title="Bill" />
      <CardBody>
        <dl className="space-y-1.5 text-sm tabular-nums">
          {rows.map(([label, value, note]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-stone-500">
                {label}
                {note && <span className="block text-xs">{note}</span>}
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd>{money(order.total)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-stone-500">Paid</dt>
            <dd>{money(order.amountPaid)}</dd>
          </div>
          {Number(order.amountRefunded) > 0 && (
            <div className="flex justify-between text-red-600">
              <dt>Refunded</dt>
              <dd>− {money(order.amountRefunded)}</dd>
            </div>
          )}
          {Number(order.balanceDue) > 0 && (
            <div className="flex justify-between font-semibold text-amber-700">
              <dt>Balance due</dt>
              <dd>{money(order.balanceDue)}</dd>
            </div>
          )}
        </dl>
      </CardBody>
    </Card>
  );
}

function OrderPaymentsCard({
  order,
  money,
  timeZone,
  canRefund,
  onRefund,
}: {
  order: OrderDetail;
  money: MoneyFormatter;
  timeZone?: string;
  canRefund: boolean;
  onRefund: (payment: OrderDetail["payments"][number]) => void;
}) {
  return (
    <Card>
      <CardHeader
        title="Payments"
        description="Card, QR and wallet payments are recorded by staff, not verified with a provider."
      />
      {order.payments.length === 0 ? (
        <CardBody className="text-sm text-stone-500">No payments recorded.</CardBody>
      ) : (
        <ul className="divide-y divide-stone-100">
          {order.payments.map((payment) => {
            const refundableAmount = Number(payment.amount) - Number(payment.amountRefunded);
            return (
              <li key={payment.id} className="px-5 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PaymentMethodBadge method={payment.method} />
                    <span className="font-medium tabular-nums">{money(payment.amount)}</span>
                    {payment.reference && (
                      <span className="text-stone-500">#{payment.reference}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-stone-500">
                    <span>
                      {formatDateTime(payment.createdAt, timeZone)} · {payment.receivedBy.name}
                    </span>
                    {canRefund && refundableAmount > 0 && (
                      <Button size="sm" variant="outline" onClick={() => onRefund(payment)}>
                        <RotateCcw className="size-3.5" />
                        Refund
                      </Button>
                    )}
                  </div>
                </div>
                {payment.tenderedAmount && (
                  <p className="mt-1 text-xs text-stone-500">
                    Tendered {money(payment.tenderedAmount)} · change {money(payment.changeAmount)}
                  </p>
                )}
                {payment.refunds.map((refund) => (
                  <p key={refund.id} className="mt-1 text-xs text-red-600">
                    Refunded {money(refund.amount)} ({refund.method.toLowerCase()}) —{" "}
                    {refund.reason} · {refund.issuedBy.name},{" "}
                    {formatDateTime(refund.createdAt, timeZone)}
                  </p>
                ))}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function OrderDetailsCard({ order }: { order: OrderDetail }) {
  const rows: [string, ReactNode][] = [
    ["Type", ORDER_TYPE_LABEL[order.type]],
    ...(order.table
      ? [
          [
            "Table",
            `${order.table.name}${order.table.section ? ` · ${order.table.section}` : ""}`,
          ] as [string, string],
        ]
      : []),
    ...(order.guestCount ? [["Guests", String(order.guestCount)] as [string, string]] : []),
    ...(order.customerName || order.customer
      ? [
          [
            "Customer",
            order.customer ? (
              <Link
                key="c"
                to={`/customers/${order.customer.id}`}
                className="text-brand-700 hover:underline"
              >
                {order.customerName ?? order.customer.name}
              </Link>
            ) : (
              order.customerName
            ),
          ] as [string, ReactNode],
        ]
      : []),
    ...(order.customerPhone ? [["Phone", order.customerPhone] as [string, string]] : []),
    ...(order.deliveryAddress ? [["Address", order.deliveryAddress] as [string, string]] : []),
    ...(order.notes ? [["Notes", order.notes] as [string, string]] : []),
    ...(order.cancelReason
      ? [
          [
            "Cancelled",
            `${order.cancelReason}${order.cancelledBy ? ` — ${order.cancelledBy.name}` : ""}`,
          ] as [string, string],
        ]
      : []),
    ...(order.mergedIntoId
      ? [
          [
            "Merged into",
            <Link
              key="m"
              to={`/orders/${order.mergedIntoId}`}
              className="text-brand-700 hover:underline"
            >
              View order
            </Link>,
          ] as [string, ReactNode],
        ]
      : []),
  ];
  return (
    <Card>
      <CardHeader title="Details" />
      <CardBody>
        <dl className="space-y-2 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[6rem_1fr] gap-2">
              <dt className="text-stone-500">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}

function OrderTimelineCard({ order, timeZone }: { order: OrderDetail; timeZone?: string }) {
  return (
    <Card>
      <CardHeader title="Status history" />
      <CardBody>
        <ol className="relative space-y-4 border-l border-stone-200 pl-4">
          {order.statusHistory.map((statusChange) => (
            <li key={statusChange.id} className="text-sm">
              <span
                className="bg-brand-600 absolute -left-1.5 mt-1.5 size-3 rounded-full border-2 border-white"
                aria-hidden
              />
              <p className="font-medium">{ORDER_STATUS_LABEL[statusChange.toStatus]}</p>
              <p className="text-xs text-stone-500">
                {formatDateTime(statusChange.createdAt, timeZone)} · {statusChange.changedBy.name}
              </p>
              {statusChange.note && <p className="text-xs text-stone-600">{statusChange.note}</p>}
            </li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}
