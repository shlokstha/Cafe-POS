import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth";
import { printerApi, printerKeys } from "../api/printer-api";
import type { PrinterInput } from "../types/printer.types";

export function usePrinters() {
  const { can } = useAuth();
  return useQuery({
    queryKey: printerKeys.list(),
    queryFn: printerApi.list,
    enabled: can("settings:write"),
  });
}

export function usePrinterOptions(enabled: boolean) {
  const { can } = useAuth();
  return useQuery({
    queryKey: printerKeys.options(),
    queryFn: printerApi.options,
    enabled: enabled && can("orders:read"),
    staleTime: 0,
  });
}

export function useSavePrinter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: PrinterInput }) =>
      id ? printerApi.update(id, body) : printerApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: printerKeys.all });
    },
  });
}

export function useDeletePrinter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: printerApi.delete,
    retry: false,
    meta: { skipErrorToast: true },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: printerKeys.all });
    },
  });
}

export function useTestPrinter() {
  return useMutation({
    mutationFn: (id: string) => {
      if (!navigator.onLine)
        throw new Error("You are offline. Reconnect before testing the connection.");
      return printerApi.test(id);
    },
    retry: false,
    networkMode: "always",
  });
}

export function usePrintTestReceipt() {
  return useMutation({
    mutationFn: (id: string) => {
      if (!navigator.onLine) throw new Error("You are offline. Reconnect before sending a test print.");
      return printerApi.testPrint(id);
    },
    retry: false,
    networkMode: "always",
  });
}
