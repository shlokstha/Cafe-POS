import { CheckCircle2, Printer } from "lucide-react";
import { Button, Dialog } from "@/components/ui";
import { useFormatters } from "@/features/settings";

export interface CompletedPayment {
  orderId: string;
  orderNumber: string;
  total: string;
  change: string | null;
}

interface PaymentCompleteDialogProps {
  result: CompletedPayment | null;
  onClose: () => void;
  onPrint: (orderId: string) => void;
}

/** Shown after an order is paid in full. The cart behind it is already cleared. */
export function PaymentCompleteDialog({ result, onClose, onPrint }: PaymentCompleteDialogProps) {
  const { money } = useFormatters();
  return (
    <Dialog open={Boolean(result)} onClose={onClose} title="Payment complete" size="sm">
      {result && (
        <div className="flex flex-col items-center py-2 text-center">
          <CheckCircle2 className="size-14 text-emerald-600" aria-hidden />
          <p className="mt-3 text-lg font-semibold">
            {result.orderNumber} · Paid {money(result.total)}
          </p>
          {result.change && (
            <p
              className="mt-3 rounded-xl bg-amber-50 px-6 py-3 text-2xl font-bold text-amber-800"
              role="status"
            >
              Change due: {money(result.change)}
            </p>
          )}
          <div className="mt-6 flex w-full gap-2">
            <Button
              variant="outline"
              size="lg"
              className="flex-1"
              onClick={() => onPrint(result.orderId)}
            >
              <Printer className="size-5" />
              Print receipt
            </Button>
            <Button size="lg" className="flex-1" onClick={onClose} autoFocus>
              Done
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
