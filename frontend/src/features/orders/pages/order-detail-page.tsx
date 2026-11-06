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
import { useOrder, useOrderMutation } from "../hooks/use-orders";
import type { OrderDetail } from "../types/order.types";

export default function OrderDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const { money, timeZone, settings } = useFormatters();
  const query = useOrder(id);
  const cancel = useOrderMutation((v: { id: string; reason: string }) =>
    orderApi.cancel(v.id, v.reason),
  );
  const [receipt, setReceipt] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [refunding, setRefunding] = useState<RefundablePayment | null>(null);

  if (query.isLoading) return <PageLoader />;
  if (query.error || !query.data)
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const order = query.data;
  const active = order.status === "OPEN" || order.status === "HELD";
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
          {active && can("orders:create") && (
            <Button onClick={() => navigate(`/pos?order=${order.id}`)}>
              <ShoppingCart className="size-4" />
              Open in POS
            </Button>
          )}
          <Button variant="outline" onClick={() => setReceipt(true)}>
            <Printer className="size-4" />
            {order.receiptPrintCount > 0
              ? "Reprint receipt"
              : active
                ? "Print bill"
                : "Print receipt"}
          </Button>
          {active && can("orders:cancel") && (
            <Button
              variant="outline"
              className="text-red-600"
              disabled={netPaid > 0}
              title={netPaid > 0 ? "Refund payments first" : undefined}
              onClick={() => setCancelling(true)}
            >
              <XCircle className="size-4" />
              Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <ItemsCard order={order} money={money} />
          <PaymentsCard
            order={order}
            money={money}
            timeZone={timeZone}
            canRefund={can("payments:refund")}
            onRefund={(p) => setRefunding({ ...p, orderNumber: order.orderNumber })}
          />
        </div>
        <div className="space-y-6">
          <TotalsCard order={order} money={money} taxName={settings?.taxName ?? "Tax"} />
          <DetailsCard order={order} />
          <TimelineCard order={order} timeZone={timeZone} />
        </div>
      </div>

      <ReceiptDialog orderId={receipt ? order.id : null} onClose={() => setReceipt(false)} />
      <RefundDialog payment={refunding} onClose={() => setRefunding(null)} />
      <CancelOrderDialog
        open={cancelling}
        orderNumber={order.orderNumber}
        pending={cancel.isPending}
        onClose={() => setCancelling(false)}
        onConfirm={(reason) =>
          cancel.mutate(
            { id: order.id, reason },
            {
              onSuccess: () => {
                toast.success("Order cancelled");
                setCancelling(false);
              },
            },
          )
        }
      />
    </>
  );
}

type Money = (v: string | number | null | undefined) => string;

function ItemsCard({ order, money }: { order: OrderDetail; money: Money }) {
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
            {order.items.map((i) => (
              <tr key={i.id} className="align-top">
                <td className="px-5 py-3">
                  <p className="font-medium">
                    {i.productName}
                    {i.variantName && <span className="text-stone-500"> · {i.variantName}</span>}
                  </p>
                  {i.addons.map((a) => (
                    <p key={a.id} className="text-xs text-stone-500">
                      + {a.addonName} <span className="text-stone-400">({a.groupName})</span>{" "}
                      {Number(a.price) > 0 && money(a.price)}
                    </p>
                  ))}
                  {i.notes && <p className="text-xs text-amber-700 italic">“{i.notes}”</p>}
                  {!i.isTaxable && <Badge className="mt-1">Tax exempt</Badge>}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{i.quantity}</td>
                <td className="px-3 py-3 text-right tabular-nums">{money(i.unitPrice)}</td>
                <td className="px-5 py-3 text-right font-medium tabular-nums">
                  {money(i.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function TotalsCard({
  order,
  money,
  taxName,
}: {
  order: OrderDetail;
  money: Money;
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

function PaymentsCard({
  order,
  money,
  timeZone,
  canRefund,
  onRefund,
}: {
  order: OrderDetail;
  money: Money;
  timeZone?: string;
  canRefund: boolean;
  onRefund: (p: OrderDetail["payments"][number]) => void;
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
          {order.payments.map((p) => {
            const refundable = Number(p.amount) - Number(p.amountRefunded);
            return (
              <li key={p.id} className="px-5 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PaymentMethodBadge method={p.method} />
                    <span className="font-medium tabular-nums">{money(p.amount)}</span>
                    {p.reference && <span className="text-stone-500">#{p.reference}</span>}
                  </div>
                  <div className="flex items-center gap-3 text-stone-500">
                    <span>
                      {formatDateTime(p.createdAt, timeZone)} · {p.receivedBy.name}
                    </span>
                    {canRefund && refundable > 0 && (
                      <Button size="sm" variant="outline" onClick={() => onRefund(p)}>
                        <RotateCcw className="size-3.5" />
                        Refund
                      </Button>
                    )}
                  </div>
                </div>
                {p.tenderedAmount && (
                  <p className="mt-1 text-xs text-stone-500">
                    Tendered {money(p.tenderedAmount)} · change {money(p.changeAmount)}
                  </p>
                )}
                {p.refunds.map((r) => (
                  <p key={r.id} className="mt-1 text-xs text-red-600">
                    Refunded {money(r.amount)} ({r.method.toLowerCase()}) — {r.reason} ·{" "}
                    {r.issuedBy.name}, {formatDateTime(r.createdAt, timeZone)}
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

function DetailsCard({ order }: { order: OrderDetail }) {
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

function TimelineCard({ order, timeZone }: { order: OrderDetail; timeZone?: string }) {
  return (
    <Card>
      <CardHeader title="Status history" />
      <CardBody>
        <ol className="relative space-y-4 border-l border-stone-200 pl-4">
          {order.statusHistory.map((h) => (
            <li key={h.id} className="text-sm">
              <span
                className="bg-brand-600 absolute -left-1.5 mt-1.5 size-3 rounded-full border-2 border-white"
                aria-hidden
              />
              <p className="font-medium">{ORDER_STATUS_LABEL[h.toStatus]}</p>
              <p className="text-xs text-stone-500">
                {formatDateTime(h.createdAt, timeZone)} · {h.changedBy.name}
              </p>
              {h.note && <p className="text-xs text-stone-600">{h.note}</p>}
            </li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}
