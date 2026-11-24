import type { ThermalPrinter } from "node-thermal-printer";
import { money, toMoneyString } from "../../../lib/money.js";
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
  const pair = (label: unknown, value: unknown) => {
    const left = sanitizePrinterText(label);
    const right = sanitizePrinterText(value);
    if (left.length + right.length + 2 > printer.getWidth()) {
      line(left);
      printer.alignRight();
      line(right);
      printer.alignLeft();
    } else {
      printer.leftRight(left, right);
    }
  };
  const amount = (label: string, value: string) =>
    pair(label, `${business.currencySymbol} ${value}`);
  const readableLabel = (value: string) =>
    value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ");
  printer.bold(false);
  printer.alignCenter();
  printer.bold(true);
  line(business.businessName);
  printer.bold(false);

  if (business.address) line(business.address);
  if (business.phone) line(`Tel: ${business.phone}`);
  if (business.taxRegistrationNumber)
    line(`${business.taxName} No: ${business.taxRegistrationNumber}`);
  if (business.receiptHeader) line(business.receiptHeader);

  printer.drawLine();
  printer.setTextNormal();
  printer.alignCenter();
  printer.bold(true);
  line(`Order No: ${order.orderNumber}`);
  printer.drawLine();
  printer.alignLeft();
  printer.bold(false);
  line(
    `Date: ${new Date(order.createdAt).toLocaleString("en-GB", {
      timeZone: business.timezone,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })}`,
  );

  line(`Order type: ${readableLabel(order.type)}`);
  line(`Order status: ${readableLabel(order.status)}`);
  line(`Payment: ${readableLabel(order.paymentStatus)}`);
  if (order.table) {
    line(`Table: ${order.table.name}${order.table.section ? ` / ${order.table.section}` : ""}`);
  }

  line(`Served by: ${order.createdBy.name}`);
  if (order.customerName) line(`Customer: ${order.customerName}`);
  if (order.customerPhone) line(`Contact: ${order.customerPhone}`);
  if (order.deliveryAddress) line(`Deliver to: ${order.deliveryAddress}`);
  printer.drawLine();
  pair("QTY x ITEM", "AMOUNT");

  for (const item of order.items) {
    printer.bold(true);
    pair(`${item.quantity} x ${item.productName}`, item.lineTotal);
    printer.bold(false);
    if (item.variantName) line(`  ${item.variantName}`);
    for (const addon of item.addons) pair(`  + ${addon.addonName}`, addon.price);
    if (item.notes) line(`  Note: ${item.notes}`);
  }

  printer.drawLine();

  amount("Subtotal", order.subtotal);
  amount(
    `Discount${order.discountType === "PERCENTAGE" ? ` (${Number(order.discountValue)}%)` : ""}`,
    Number(order.discountAmount) > 0 ? `-${order.discountAmount}` : order.discountAmount,
  );
  if (order.discountReason) line(`  ${order.discountReason}`);
  amount("Delivery", order.deliveryFee);
  if (Number(order.serviceChargeAmount) > 0)
    amount(`Service (${order.serviceChargeRate}%)`, order.serviceChargeAmount);
  if (Number(order.taxAmount) > 0)
    amount(`${business.taxName} (${order.taxRate}%)`, order.taxAmount);
  printer.drawLine();
  printer.bold(true);
  amount("TOTAL", order.total);
  printer.bold(false);
  amount("Paid", order.amountPaid);
  const change = order.payments.reduce(
    (total, payment) => total.plus(payment.changeAmount),
    money(0),
  );
  amount("Change", toMoneyString(change));
  if (Number(order.amountRefunded) > 0) amount("Refunded", order.amountRefunded);
  if (Number(order.balanceDue) > 0) amount("Balance due", order.balanceDue);
  printer.drawLine();
  if (order.notes) {
    line(`Note: ${order.notes}`);
  }
  printer.alignCenter();
  if (business.receiptFooter) {
    line(business.receiptFooter);
  }
  printer.cut();
}
