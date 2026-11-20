import type { ThermalPrinter } from "node-thermal-printer";
import type { loadOrderDetail } from "../../../models/orders.model.js";
import type { toSettingsDto } from "../../../models/settings.model.js";
import { sanitizePrinterText } from "../printer.js";

export type OrderReceipt = {
  order: Awaited<ReturnType<typeof loadOrderDetail>>;
  business: ReturnType<typeof toSettingsDto>;
};

/** Build the customer receipt from saved order values; no database or network calls. */
export function renderOrderReceipt(printer: ThermalPrinter, receipt: OrderReceipt): void {
  const { order, business } = receipt;
  const line = (value: unknown) => printer.println(sanitizePrinterText(value));
  const pair = (label: unknown, value: unknown) =>
    printer.leftRight(sanitizePrinterText(label), sanitizePrinterText(value));
  const amount = (label: string, value: string) =>
    pair(label, `${business.currencySymbol} ${value}`);
  const readableLabel = (value: string) =>
    value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ");
  printer.alignCenter();
  printer.bold(true);
  line(business.businessName);
  printer.bold(false);

  for (const value of [business.address, business.phone, business.taxRegistrationNumber]) {
    if (value) line(value);
  }

  printer.alignLeft();
  printer.drawLine();
  line(`Receipt: ${order.orderNumber}`);
  line(
    new Date(order.createdAt).toLocaleString("en-GB", {
      timeZone: business.timezone,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
  );

  pair("Order type", readableLabel(order.type));
  pair("Order status", readableLabel(order.status));
  pair("Payment", readableLabel(order.paymentStatus));
  if (order.table) line(`Table: ${order.table.name}`);

  line(`Served by: ${order.createdBy.name}`);
  for (const value of [order.customerName, order.customerPhone, order.deliveryAddress])
    if (value) line(value);
  printer.drawLine();

  for (const item of order.items) {
    pair(`${item.quantity} x ${item.productName}`, item.lineTotal);
    if (item.variantName) line(`  ${item.variantName}`);
    for (const addon of item.addons) pair(`  + ${addon.addonName}`, addon.price);
    if (item.notes) line(`  Note: ${item.notes}`);
  }

  printer.drawLine();

  amount("Subtotal", order.subtotal);
  amount("Discount", order.discountAmount);
  if (order.discountReason) line(order.discountReason);
  amount("Delivery", order.deliveryFee);
  if (Number(order.serviceChargeAmount) > 0)
    amount(`Service (${order.serviceChargeRate}%)`, order.serviceChargeAmount);
  if (Number(order.taxAmount) > 0)
    amount(`${business.taxName} (${order.taxRate}%)`, order.taxAmount);
  printer.bold(true);
  amount("TOTAL", order.total);
  printer.bold(false);
  amount("Paid", order.amountPaid);
  // amount("Refunded", order.amountRefunded);
  // amount("Balance due", order.balanceDue);
  // for (const payment of order.payments) {
  //   amount(payment.method, payment.amount);
  //   if (payment.tenderedAmount) amount("Tendered", payment.tenderedAmount);
  //   amount("Change", payment.changeAmount);
  //   for (const refund of payment.refunds) amount(`Refund (${refund.method})`, refund.amount);
  // }
  if (order.notes) line(`Note: ${order.notes}`);
  if (business.receiptFooter) {
    printer.alignCenter();
    line(business.receiptFooter);
  }
  printer.cut();
}
