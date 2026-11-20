import type { ThermalPrinter } from "node-thermal-printer";
import { sanitizePrinterText } from "../printer.js";

export function renderTestReceipt(
  printer: ThermalPrinter,
  details: { name: string; ipAddress: string; port: number },
): void {
  printer.alignCenter();
  printer.bold(true);
  printer.println("PRINTER TEST");
  printer.bold(false);
  printer.println(sanitizePrinterText(details.name));
  printer.println(`${details.ipAddress}:${details.port}`);
  printer.println(new Date().toISOString());
  printer.drawLine();
  printer.println("If you can read this, printing is working.");
  printer.newLine();
  printer.cut();
}
