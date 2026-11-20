export interface Printer {
  id: string;
  name: string;
  ipAddress: string;
  port: number;
  printerType: "EPSON" | "STAR";
  paperWidth: 58 | 80;
  isDefault: boolean;
  isActive: boolean;
}

export type PrinterInput = Omit<Printer, "id">;
