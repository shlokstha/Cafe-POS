import { ThermalPrinter, PrinterTypes, CharacterSet, BreakLine } from "node-thermal-printer";
import { isPrivatePrinterAddress } from "../../models/printers.model.js";

export const PRINTER_TIMEOUT_MS = 3000;

export type PrinterTarget = {
  ipAddress: string;
  port: number;
  printerType: "EPSON" | "STAR";
  paperWidth: number;
};

/** Keep dynamic text from injecting printer commands or extra receipt lines. */
export function sanitizePrinterText(value: unknown): string {
  return String(value ?? "").replace(/[\p{Cc}\p{Cf}]/gu, (character) =>
    /[\n\r\t]/.test(character) ? " " : "",
  );
}

export function createNetworkPrinter(target: PrinterTarget): ThermalPrinter {
  if (!isPrivatePrinterAddress(target.ipAddress) || target.port !== 9100) {
    throw new Error("Unsafe saved printer destination");
  }
  return new ThermalPrinter({
    type: target.printerType === "STAR" ? PrinterTypes.STAR : PrinterTypes.EPSON,
    interface: `tcp://${target.ipAddress}:9100`,
    width: target.paperWidth === 58 ? 32 : 48,
    characterSet: CharacterSet.PC437_USA,
    breakLine: BreakLine.WORD,
    options: { timeout: PRINTER_TIMEOUT_MS },
  });
}
