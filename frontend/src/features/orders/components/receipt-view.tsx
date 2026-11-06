import { formatMoney, formatDateTime, ORDER_TYPE_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { OrderReceipt } from "../types/order.types";

/** Narrow (80mm) receipt layout; the `.print-area` class makes it the only thing printed. */
export function ReceiptView({ receipt }: { receipt: OrderReceipt }) {
  const { order, business } = receipt;
  const m = (v: string | number) => formatMoney(v);
  const isBill = order.status !== "COMPLETED";
  const reprint = order.receiptPrintCount > 1;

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
          {reprint ? " — REPRINT" : ""}
        </p>
      </div>
      <Divider />
      <Line left="Order" right={order.orderNumber} />
      <Line
        left="Date"
        right={formatDateTime(order.completedAt ?? order.createdAt, business.timezone)}
      />
      <Line
        left="Type"
        right={`${ORDER_TYPE_LABEL[order.type]}${order.table ? ` · Table ${order.table.name}` : ""}`}
      />
      {(order.customerName || order.customer) && (
        <Line left="Customer" right={order.customerName ?? order.customer?.name ?? ""} />
      )}
      {order.deliveryAddress && <p>Deliver to: {order.deliveryAddress}</p>}
      <Line left="Served by" right={order.createdBy.name} />
      <Divider />
      {order.items.map((i) => (
        <div key={i.id} className="mb-1">
          <Line
            left={`${i.quantity} × ${i.productName}${i.variantName ? ` (${i.variantName})` : ""}`}
            right={m(i.lineTotal)}
          />
          {i.addons.map((a) => (
            <p key={a.id} className="pl-3">
              + {a.addonName}
              {Number(a.price) > 0 ? ` ${m(a.price)}` : ""}
            </p>
          ))}
          {i.quantity > 1 && <p className="pl-3">@ {m(i.unitPrice)}</p>}
          {i.notes && <p className="pl-3 italic">“{i.notes}”</p>}
        </div>
      ))}
      <Divider />
      <Line left="Subtotal" right={m(order.subtotal)} />
      {Number(order.discountAmount) > 0 && (
        <Line
          left={`Discount${order.discountType === "PERCENTAGE" ? ` (${Number(order.discountValue)}%)` : ""}`}
          right={`-${m(order.discountAmount)}`}
        />
      )}
      {Number(order.serviceChargeAmount) > 0 && (
        <Line
          left={`Service (${Number(order.serviceChargeRate)}%)`}
          right={m(order.serviceChargeAmount)}
        />
      )}
      {Number(order.taxAmount) > 0 && (
        <Line left={`${business.taxName} (${Number(order.taxRate)}%)`} right={m(order.taxAmount)} />
      )}
      {Number(order.deliveryFee) > 0 && <Line left="Delivery" right={m(order.deliveryFee)} />}
      <div className="mt-1 flex justify-between border-t border-dashed border-black pt-1 text-sm font-bold">
        <span>TOTAL {business.currency}</span>
        <span>{m(order.total)}</span>
      </div>
      {order.payments.length > 0 && (
        <>
          <Divider />
          {order.payments.map((p) => (
            <div key={p.id}>
              <Line
                left={`${PAYMENT_METHOD_LABEL[p.method]}${p.reference ? ` #${p.reference}` : ""}`}
                right={m(p.tenderedAmount ?? p.amount)}
              />
              {Number(p.changeAmount) > 0 && <Line left="Change" right={m(p.changeAmount)} />}
              {p.refunds.map((r) => (
                <Line
                  key={r.id}
                  left={`Refund (${PAYMENT_METHOD_LABEL[r.method]})`}
                  right={`-${m(r.amount)}`}
                />
              ))}
            </div>
          ))}
          {Number(order.balanceDue) > 0 && <Line left="Balance due" right={m(order.balanceDue)} />}
        </>
      )}
      <Divider />
      {business.receiptFooter && <p className="text-center">{business.receiptFooter}</p>}
    </div>
  );
}

function Line({ left, right }: { left: string; right: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="min-w-0 break-words">{left}</span>
      <span className="shrink-0 tabular-nums">{right}</span>
    </div>
  );
}

const Divider = () => <div className="my-1.5 border-t border-dashed border-black" />;
