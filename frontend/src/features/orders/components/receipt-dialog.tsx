import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { ErrorState, PageLoader } from "@/components/feedback/states";
import { FormField } from "@/components/forms";
import { Button, Dialog, Select } from "@/components/ui";
import { printerApi, usePrinterOptions } from "@/features/printers";
import { orderApi, useOrderReceipt } from "../hooks/use-orders";
import { ReceiptView } from "./receipt-view";

/** Direct handoff and browser printing are separate, explicit actions. */
export function ReceiptDialog({
  orderId,
  onClose,
}: {
  orderId: string | null;
  onClose: () => void;
}) {
  // Reset the selected printer and result when the dialog is reopened.
  return <ReceiptContent key={orderId ?? "closed"} orderId={orderId} onClose={onClose} />;
}

function ReceiptContent({ orderId, onClose }: { orderId: string | null; onClose: () => void }) {
  const receiptQuery = useOrderReceipt(orderId);
  const printersQuery = usePrinterOptions(Boolean(orderId));
  const [selectedPrinterId, setSelectedPrinterId] = useState("");
  const activePrinters = printersQuery.data?.filter((printer) => printer.isActive) ?? [];
  const printerId = activePrinters.some((printer) => printer.id === selectedPrinterId)
    ? selectedPrinterId
    : ((activePrinters.find((printer) => printer.isDefault) ?? activePrinters[0])?.id ?? "");
  const direct = useMutation({
    retry: false,
    networkMode: "always",
    meta: { skipErrorToast: true },
    mutationFn: async () => {
      if (!navigator.onLine) throw new Error("You are offline. Reconnect before printing.");
      if (!orderId || !printerId) throw new Error("Select a receipt and printer first.");
      return printerApi.print(orderId, printerId);
    },
    onSuccess: async () => {
      await receiptQuery.refetch();
    },
  });
  const browserLocked = useRef(false);
  const browserPrint = useMutation({
    retry: false,
    networkMode: "always",
    mutationFn: async () => {
      if (!navigator.onLine)
        throw new Error("You are offline. Reconnect before recording a browser print.");
      if (!orderId) throw new Error("No receipt selected");
      return orderApi.recordPrint(orderId);
    },
    onSuccess: async () => {
      const refreshed = await receiptQuery.refetch();
      if (refreshed.isError)
        throw new Error(
          "Could not refresh the receipt. Please check before trying browser print again.",
        );
      window.print();
    },
    onSettled: () => {
      browserLocked.current = false;
    },
  });
  const busy = direct.isPending || browserPrint.isPending;
  const close = () => {
    if (!busy) onClose();
  };
  const printInBrowser = () => {
    if (busy || browserLocked.current) return;
    browserLocked.current = true;
    browserPrint.mutate();
  };

  return (
    <Dialog
      open={Boolean(orderId)}
      onClose={close}
      title="Receipt"
      size="sm"
      dismissible={!busy}
      footer={
        <>
          <Button variant="outline" onClick={close} disabled={busy}>
            Close
          </Button>
          <Button
            variant="outline"
            onClick={printInBrowser}
            loading={browserPrint.isPending}
            disabled={busy || !receiptQuery.data}
          >
            Browser print
          </Button>
          <Button
            onClick={() => direct.mutate()}
            loading={direct.isPending}
            disabled={busy || !receiptQuery.data || !printerId}
          >
            <Printer className="size-4" />
            Send to printer
          </Button>
        </>
      }
    >
      <div className="mb-4 space-y-3">
        <FormField
          label="Receipt printer"
          hint="Direct printing is sent through the backend, not this browser."
        >
          <Select
            value={printerId}
            onChange={(event) => setSelectedPrinterId(event.target.value)}
            disabled={busy || !activePrinters.length}
          >
            {!activePrinters.length && (
              <option value="">
                {printersQuery.isLoading ? "Loading printers…" : "No active network printers"}
              </option>
            )}
            {activePrinters.map((printer) => (
              <option key={printer.id} value={printer.id}>
                {printer.name}
                {printer.isDefault ? " (default)" : ""}
              </option>
            ))}
          </Select>
        </FormField>
        {printersQuery.error && (
          <ErrorState error={printersQuery.error} onRetry={() => void printersQuery.refetch()} />
        )}
        {direct.isSuccess && (
          <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-stone-700">
            Sent to printer. Check the device for physical output.
          </p>
        )}
        {direct.error && (
          <p role="alert" className="text-sm text-red-600">
            {direct.error.message} Check the printer before trying again; it may already have
            received the receipt.
          </p>
        )}
        {browserPrint.error && (
          <p role="alert" className="text-sm text-red-600">
            {browserPrint.error.message}
          </p>
        )}
      </div>
      {receiptQuery.isLoading ? (
        <PageLoader />
      ) : receiptQuery.error ? (
        <ErrorState error={receiptQuery.error} onRetry={() => void receiptQuery.refetch()} />
      ) : receiptQuery.data ? (
        <div className="rounded-lg border border-stone-200 bg-white p-4">
          <ReceiptView receipt={receiptQuery.data} />
        </div>
      ) : null}
    </Dialog>
  );
}
