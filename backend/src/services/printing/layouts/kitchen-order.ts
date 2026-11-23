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
  printer.alignCenter();
  printer.bold(true);
  line("KITCHEN ORDER");
  line("ADDITIONS / NEW ITEMS ONLY");
  printer.bold(false);
  line(business.businessName);
  printer.alignLeft();
  printer.drawLine();
  line(`Order: ${order.orderNumber}`);
  line(`Type: ${{ DINE_IN: "Dine in", TAKEAWAY: "Takeaway", DELIVERY: "Delivery" }[order.type]}`);
  line(`Sent: ${sentAt.toLocaleString("en-GB", { timeZone: business.timezone, hour12: false })}`);
  if (order.table) {
    line(`Table: ${order.table.name}`);
    if (order.table.section) line(`Area: ${order.table.section}`);
  }
  if (order.guestCount) line(`Guests: ${order.guestCount}`);
  line(`Taken by: ${order.createdBy.name}`);
  printer.drawLine();
  for (const item of order.items) {
    printer.bold(true);
    line(`${item.quantity} x ${item.productName}`);
    printer.bold(false);
    if (item.variantName) line(`  Variant: ${item.variantName}`);
    for (const addon of item.addons) line(`  + ${addon.groupName}: ${addon.addonName}`);
    if (item.notes) line(`  Note: ${item.notes}`);
    printer.newLine();
  }
  if (order.notes) {
    printer.drawLine();
    line(`Order note: ${order.notes}`);
  }
  printer.drawLine();
  line("Prepare only the quantities above.");
  printer.cut();
}
