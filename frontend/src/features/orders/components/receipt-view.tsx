import { formatMoney, formatDateTime, ORDER_TYPE_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { OrderReceipt } from "../types/order.types";

/** Narrow (80mm) receipt layout; the `.print-area` class makes it the only thing printed. */
export function ReceiptView({ receipt }: { receipt: OrderReceipt }) {
  const { order, business } = receipt;
  const formatReceiptAmount = (amount: string | number) => formatMoney(amount);
  const isBill = order.status !== "COMPLETED";
  const isReprint = order.receiptPrintCount > 1;

  return (
    <div className="print-area mx-auto max-w-[80mm] font-mono text-[12px] leading-snug text-black">
      <div className="text-center">
        {business.receiptShowLogo && business.logoUrl && (
          <img src={business.logoUrl} alt="" className="mx-auto mb-1 h-12 object-contain" />
        )}
        <p className="text-sm font-bold">{business.businessName}</p>
        {business.address && <p>{business.address}</p>}
        {business.phone && <p>Tel: {business.phone}</p>}
        {business.taxRegistrationNumber && (
          <p>
            {business.taxName} No: {business.taxRegistrationNumber}
          </p>
        )}
        {business.receiptHeader && <p className="mt-1">{business.receiptHeader}</p>}
        <p className="mt-2 font-bold">
          {isBill ? "BILL" : "RECEIPT"}
          {isReprint ? " — REPRINT" : ""}
        </p>
      </div>
      <ReceiptDivider />
      <ReceiptLine left="Order" right={order.orderNumber} />
      <ReceiptLine
        left="Date"
        right={formatDateTime(order.completedAt ?? order.createdAt, business.timezone)}
      />
      <ReceiptLine
        left="Type"
        right={`${ORDER_TYPE_LABEL[order.type]}${order.table ? ` · Table ${order.table.name}` : ""}`}
      />
      {(order.customerName || order.customer) && (
        <ReceiptLine left="Customer" right={order.customerName ?? order.customer?.name ?? ""} />
      )}
      {order.deliveryAddress && <p>Deliver to: {order.deliveryAddress}</p>}
      <ReceiptLine left="Served by" right={order.createdBy.name} />
      <ReceiptDivider />
      {order.items.map((orderItem) => (
        <div key={orderItem.id} className="mb-1">
          <ReceiptLine
            left={`${orderItem.quantity} × ${orderItem.productName}${orderItem.variantName ? ` (${orderItem.variantName})` : ""}`}
            right={formatReceiptAmount(orderItem.lineTotal)}
          />
          {orderItem.addons.map((addon) => (
            <p key={addon.id} className="pl-3">
              + {addon.addonName}
              {Number(addon.price) > 0 ? ` ${formatReceiptAmount(addon.price)}` : ""}
            </p>
          ))}
          {orderItem.quantity > 1 && <p className="pl-3">@ {formatReceiptAmount(orderItem.unitPrice)}</p>}
          {orderItem.notes && <p className="pl-3 italic">“{orderItem.notes}”</p>}
        </div>
      ))}
      <ReceiptDivider />
      <ReceiptLine left="Subtotal" right={formatReceiptAmount(order.subtotal)} />
      {Number(order.discountAmount) > 0 && (
        <ReceiptLine
          left={`Discount${order.discountType === "PERCENTAGE" ? ` (${Number(order.discountValue)}%)` : ""}`}
          right={`-${formatReceiptAmount(order.discountAmount)}`}
        />
      )}
      {Number(order.serviceChargeAmount) > 0 && (
        <ReceiptLine
          left={`Service (${Number(order.serviceChargeRate)}%)`}
          right={formatReceiptAmount(order.serviceChargeAmount)}
        />
      )}
      {Number(order.taxAmount) > 0 && (
        <ReceiptLine left={`${business.taxName} (${Number(order.taxRate)}%)`} right={formatReceiptAmount(order.taxAmount)} />
      )}
      {Number(order.deliveryFee) > 0 && <ReceiptLine left="Delivery" right={formatReceiptAmount(order.deliveryFee)} />}
      <div className="mt-1 flex justify-between border-t border-dashed border-black pt-1 text-sm font-bold">
        <span>TOTAL {business.currency}</span>
        <span>{formatReceiptAmount(order.total)}</span>
      </div>
      {order.payments.length > 0 && (
        <>
          <ReceiptDivider />
          {order.payments.map((payment) => (
            <div key={payment.id}>
              <ReceiptLine
                left={`${PAYMENT_METHOD_LABEL[payment.method]}${payment.reference ? ` #${payment.reference}` : ""}`}
                right={formatReceiptAmount(payment.tenderedAmount ?? payment.amount)}
              />
              {Number(payment.changeAmount) > 0 && <ReceiptLine left="Change" right={formatReceiptAmount(payment.changeAmount)} />}
              {payment.refunds.map((refund) => (
                <ReceiptLine
                  key={refund.id}
                  left={`Refund (${PAYMENT_METHOD_LABEL[refund.method]})`}
                  right={`-${formatReceiptAmount(refund.amount)}`}
                />
              ))}
            </div>
          ))}
          {Number(order.balanceDue) > 0 && <ReceiptLine left="Balance due" right={formatReceiptAmount(order.balanceDue)} />}
        </>
      )}
      <ReceiptDivider />
      {business.receiptFooter && <p className="text-center">{business.receiptFooter}</p>}
    </div>
  );
}

function ReceiptLine({ left, right }: { left: string; right: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="min-w-0 break-words">{left}</span>
      <span className="shrink-0 tabular-nums">{right}</span>
    </div>
  );
}

const ReceiptDivider = () => <div className="my-1.5 border-t border-dashed border-black" />;
