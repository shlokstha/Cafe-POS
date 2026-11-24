import { formatMoney, formatDateTime } from "@/lib/format";
import type { OrderReceipt } from "../types/order.types";

/** Narrow (80mm) receipt layout; the `.print-area` class makes it the only thing printed. */
export function ReceiptView({ receipt }: { receipt: OrderReceipt }) {
  const { order, business } = receipt;
  const formatReceiptAmount = (amount: string | number) => formatMoney(amount);
  const formatTotal = (amount: string | number) =>
    formatMoney(amount, { symbol: business.currencySymbol });
  const readableLabel = (value: string) =>
    value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ");
  const change = order.payments.reduce(
    (total, payment) => total + Math.round(Number(payment.changeAmount) * 100),
    0,
  ) / 100;

  return (
    <div className="print-area mx-auto max-w-[80mm] text-left font-mono text-[12px] leading-snug text-black [overflow-wrap:anywhere]">
      <div className="text-center">
        <p className="text-sm font-bold">{business.businessName}</p>
        {business.address && <p>{business.address}</p>}
        {business.phone && <p>Tel: {business.phone}</p>}
        {business.taxRegistrationNumber && (
          <p>
            {business.taxName} No: {business.taxRegistrationNumber}
          </p>
        )}
        {business.receiptHeader && <p className="mt-1">{business.receiptHeader}</p>}
      </div>
      <ReceiptDivider />
      <p className="text-center font-bold">Order No: {order.orderNumber}</p>
      <ReceiptDivider />
      <p>Date: {formatDateTime(order.createdAt, business.timezone)}</p>
      <p>Order type: {readableLabel(order.type)}</p>
      <p>Order status: {readableLabel(order.status)}</p>
      <p>Payment: {readableLabel(order.paymentStatus)}</p>
      {order.table && (
        <p>Table: {order.table.name}{order.table.section ? ` / ${order.table.section}` : ""}</p>
      )}
      <p>Served by: {order.createdBy.name}</p>
      {order.customerName && <p>Customer: {order.customerName}</p>}
      {order.customerPhone && <p>Contact: {order.customerPhone}</p>}
      {order.deliveryAddress && <p>Deliver to: {order.deliveryAddress}</p>}
      <ReceiptDivider />
      <ReceiptLine left="QTY x ITEM" right="AMOUNT" />
      {order.items.map((orderItem) => (
        <div key={orderItem.id}>
          <div className="font-bold">
            <ReceiptLine
              left={`${orderItem.quantity} x ${orderItem.productName}`}
              right={formatReceiptAmount(orderItem.lineTotal)}
            />
          </div>
          {orderItem.variantName && <p className="pl-3">{orderItem.variantName}</p>}
          {orderItem.addons.map((addon) => (
            <div key={addon.id} className="pl-3">
              <ReceiptLine left={`+ ${addon.addonName}`} right={formatReceiptAmount(addon.price)} />
            </div>
          ))}
          {orderItem.notes && <p className="pl-3">Note: {orderItem.notes}</p>}
        </div>
      ))}
      <ReceiptDivider />
      <ReceiptLine left="Subtotal" right={formatTotal(order.subtotal)} />
      <ReceiptLine
        left={`Discount${order.discountType === "PERCENTAGE" ? ` (${Number(order.discountValue)}%)` : ""}`}
        right={formatTotal(Number(order.discountAmount) > 0 ? `-${order.discountAmount}` : order.discountAmount)}
      />
      {order.discountReason && <p className="pl-3">{order.discountReason}</p>}
      <ReceiptLine left="Delivery" right={formatTotal(order.deliveryFee)} />
      {Number(order.serviceChargeAmount) > 0 && (
        <ReceiptLine
          left={`Service (${order.serviceChargeRate}%)`}
          right={formatTotal(order.serviceChargeAmount)}
        />
      )}
      {Number(order.taxAmount) > 0 && (
        <ReceiptLine left={`${business.taxName} (${order.taxRate}%)`} right={formatTotal(order.taxAmount)} />
      )}
      <ReceiptDivider />
      <div className="font-bold">
        <ReceiptLine left="TOTAL" right={formatTotal(order.total)} />
      </div>
      <ReceiptLine left="Paid" right={formatTotal(order.amountPaid)} />
      <ReceiptLine left="Change" right={formatTotal(change)} />
      {Number(order.amountRefunded) > 0 && <ReceiptLine left="Refunded" right={formatTotal(order.amountRefunded)} />}
      {Number(order.balanceDue) > 0 && <ReceiptLine left="Balance due" right={formatTotal(order.balanceDue)} />}
      <ReceiptDivider />
      {order.notes && <p>Note: {order.notes}</p>}
      {business.receiptFooter && <p className="text-center">{business.receiptFooter}</p>}
    </div>
  );
}

function ReceiptLine({ left, right }: { left: string; right: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-2">
      <span className="min-w-0 flex-1">{left}</span>
      <span className="ml-auto max-w-full text-right tabular-nums">{right}</span>
    </div>
  );
}

const ReceiptDivider = () => <div className="my-1.5 border-t border-dashed border-black" />;
