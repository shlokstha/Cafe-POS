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
  const receiptQuery = useOrderReceipt(orderId);
  const recordPrintMutation = useRecordPrint();

  const printReceipt = () => {
    if (!orderId) return;
    recordPrintMutation.mutate(orderId, {
      onSuccess: () => {
        void receiptQuery.refetch().then(() => window.print());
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
          <Button onClick={printReceipt} loading={recordPrintMutation.isPending} disabled={!receiptQuery.data}>
            <Printer className="size-4" />
            {receiptQuery.data && receiptQuery.data.order.receiptPrintCount > 0 ? "Reprint" : "Print"}
          </Button>
        </>
      }
    >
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
