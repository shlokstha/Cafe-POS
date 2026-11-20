import { deleteData, getData, patchData, postData } from "@/lib/http";
import type { Printer, PrinterInput } from "../types/printer.types";

export const printerKeys = {
  all: ["printers"] as const,
  list: () => ["printers", "list"] as const,
  options: () => ["printers", "options"] as const,
};

export const printerApi = {
  list: () => getData<Printer[]>("/printers"),
  options: () => getData<Printer[]>("/printers/options"),
  create: (body: PrinterInput) => postData<Printer>("/printers", body),
  update: (id: string, body: Partial<PrinterInput>) => patchData<Printer>(`/printers/${id}`, body),
  delete: (id: string) => deleteData<Printer>(`/printers/${id}`),
  test: (id: string) => postData<{ connected: boolean }>(`/printers/${id}/test`),
  testPrint: (id: string) => postData<{ sent: boolean }>(`/printers/${id}/test-print`),
  print: (orderId: string, printerId?: string) =>
    postData<{ printCount: number }>(`/orders/${orderId}/print`, printerId ? { printerId } : {}),
};
