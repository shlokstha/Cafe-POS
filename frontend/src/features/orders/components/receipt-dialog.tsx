import { Printer } from "lucide-react";
import { ErrorState, PageLoader } from "@/components/feedback/states";
import { Button, Dialog } from "@/components/ui";
import { useOrderReceipt, useRecordPrint } from "../hooks/use-orders";
import { ReceiptView } from "./receipt-view";

/** Shows a printable itemized bill/receipt. Each print is counted; later prints are marked as reprints. */
export function ReceiptDialog({
  orderId,
  onClose,
}: {
  orderId: string | null;
  onClose: () => void;
}) {
  const receipt = useOrderReceipt(orderId);
  const recordPrint = useRecordPrint();

  const print = () => {
    if (!orderId) return;
    recordPrint.mutate(orderId, {
      onSuccess: () => {
        void receipt.refetch().then(() => window.print());
      },
    });
  };

  return (
    <Dialog
      open={Boolean(orderId)}
      onClose={onClose}
      title="Receipt"
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={print} loading={recordPrint.isPending} disabled={!receipt.data}>
            <Printer className="size-4" />
            {receipt.data && receipt.data.order.receiptPrintCount > 0 ? "Reprint" : "Print"}
          </Button>
        </>
      }
    >
      {receipt.isLoading ? (
        <PageLoader />
      ) : receipt.error ? (
        <ErrorState error={receipt.error} onRetry={() => void receipt.refetch()} />
      ) : receipt.data ? (
        <div className="rounded-lg border border-stone-200 bg-white p-4">
          <ReceiptView receipt={receipt.data} />
        </div>
      ) : null}
    </Dialog>
  );
}
