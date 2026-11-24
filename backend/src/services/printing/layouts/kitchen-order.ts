import type { ThermalPrinter } from "node-thermal-printer";
import { sanitizePrinterText } from "../printer.js";

/** Preparation-only data; never carry customer, payment or price fields into a kitchen order. */
export type KitchenPreparation = {
  business: { businessName: string; timezone: string };
  order: {
    orderNumber: string;
    type: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
    table: { name: string; section: string | null } | null;
    guestCount: number | null;
    createdBy: { name: string };
    notes: string | null;
    items: {
      quantity: number;
      productName: string;
      variantName: string | null;
      notes: string | null;
      addons: { groupName: string; addonName: string }[];
    }[];
  };
};

/** Only newly reserved portions, including the first kitchen order. */
export function renderKitchenOrder(
  printer: ThermalPrinter,
  { order, business }: KitchenPreparation,
  sentAt = new Date(),
): void {
  const line = (value: unknown) => printer.println(sanitizePrinterText(value));
  printer.setTextNormal();
  printer.alignLeft();
  printer.bold(true);
  line(`Order No: ${order.orderNumber}`);
  printer.bold(false);
  printer.drawLine("=");
  printer.alignCenter();
  printer.bold(true);
  printer.setTextDoubleHeight();
  line("KITCHEN ORDER");
  printer.setTextNormal();
  printer.bold(false);
  line(business.businessName);
  printer.drawLine("=");
  printer.alignLeft();
  printer.bold(true);
  if (order.table) line(`Table: ${order.table.name}`);
  printer.bold(false);
  line(`Order type: ${{ DINE_IN: "Dine in", TAKEAWAY: "Takeaway", DELIVERY: "Delivery" }[order.type]}`);
  printer.drawLine();
  line(
    `Sent: ${sentAt.toLocaleString("en-GB", {
      timeZone: business.timezone,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })}`,
  );
  if (order.table?.section) line(`Area: ${order.table.section}`);
  if (order.guestCount) line(`Guests: ${order.guestCount}`);
  line(`Taken by: ${order.createdBy.name}`);
  printer.drawLine();
  printer.bold(true);
  line("QTY x ITEM / PREPARATION");
  printer.bold(false);
  printer.drawLine();
  for (const item of order.items) {
    printer.bold(true);
    printer.setTextDoubleHeight();
    line(`${item.quantity} x ${item.productName}`);
    printer.setTextNormal();
    printer.bold(false);
    if (item.variantName) line(`  Variant: ${item.variantName}`);
    for (const addon of item.addons) line(`  + ${addon.groupName}: ${addon.addonName}`);
    if (item.notes) {
      printer.bold(true);
      line(`  NOTE: ${item.notes}`);
      printer.bold(false);
    }
    printer.newLine();
  }
  if (order.notes) {
    printer.drawLine();
    printer.bold(true);
    line("ORDER NOTE");
    line(order.notes);
    printer.bold(false);
  }
  printer.drawLine("=");
  printer.newLine();
  printer.cut();
}
