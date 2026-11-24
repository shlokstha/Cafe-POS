import { useRef, useState } from "react";
import { Send } from "lucide-react";
import { ErrorState, PageLoader } from "@/components/feedback/states";
import { FormField } from "@/components/forms";
import { Button, Dialog, Select } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { usePrinterOptions } from "@/features/printers";
import { ORDER_TYPE_LABEL } from "@/lib/format";
import { useOrder, usePrintKitchenOrder } from "../hooks/use-orders";
import { canSendKitchenOrder, pendingKitchenItems } from "../utils/kitchen-order";

export function KitchenOrderDialog({
  orderId,
  onClose,
}: {
  orderId: string | null;
  onClose: () => void;
}) {
  return <KitchenOrderContent key={orderId ?? "closed"} orderId={orderId} onClose={onClose} />;
}

function KitchenOrderContent({
  orderId,
  onClose,
}: {
  orderId: string | null;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const permitted = can("orders:create");
  const orderQuery = useOrder(permitted ? orderId : null);
  const printersQuery = usePrinterOptions(Boolean(orderId) && permitted);
  const [selectedPrinterId, setSelectedPrinterId] = useState("");
  const sending = useRef(false);
  const activePrinters = printersQuery.data?.filter((printer) => printer.isActive) ?? [];
  const printerId = activePrinters.some((printer) => printer.id === selectedPrinterId)
    ? selectedPrinterId
    : ((activePrinters.find((printer) => printer.isDefault) ?? activePrinters[0])?.id ?? "");
  const order = orderQuery.data;
  const pendingItems = order ? pendingKitchenItems(order) : [];
  const allowed = permitted && Boolean(order && canSendKitchenOrder(order));
  const send = usePrintKitchenOrder();
  const close = () => {
    if (!sending.current && !send.isPending) onClose();
  };
  const sendKitchenOrder = () => {
    if (sending.current || send.isPending || !allowed || !printerId || !orderId) return;
    sending.current = true;
    send.mutate(
      { orderId, printerId },
      {
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  };

  return (
    <Dialog
      open={Boolean(orderId)}
      onClose={close}
      title="Kitchen orders"
      description="Only new quantities are sent; previously submitted portions are excluded."
      dismissible={!send.isPending}
      footer={
        <>
          <Button variant="outline" onClick={close} disabled={send.isPending}>
            Close
          </Button>
          <Button
            onClick={sendKitchenOrder}
            loading={send.isPending}
            disabled={
              send.isPending ||
              !allowed ||
              !printerId ||
              orderQuery.isFetching ||
              orderQuery.isError ||
              printersQuery.isError
            }
          >
            <Send className="size-4" />
            Send new items
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Submitted quantities are reserved even if delivery is unconfirmed. Check the printer and
          kitchen before coordinating a missing kitchen order manually. Cancellations and table/note
          changes need manual kitchen coordination.
        </p>
        {!permitted && <p role="alert">You do not have permission to send kitchen orders.</p>}
        {orderQuery.isLoading ? (
          <PageLoader />
        ) : orderQuery.error ? (
          <ErrorState error={orderQuery.error} onRetry={() => void orderQuery.refetch()} />
        ) : order ? (
          <section
            aria-label="New kitchen items preview"
            className="space-y-3 rounded-lg border border-stone-200 p-4 break-words"
          >
            <header>
              <h3 className="font-semibold">{order.orderNumber}</h3>
              <p className="text-sm text-stone-600">{ORDER_TYPE_LABEL[order.type]}</p>
              {order.table && (
                <p className="text-sm">
                  Table {order.table.name}
                  {order.table.section ? ` · ${order.table.section}` : ""}
                </p>
              )}
            </header>
            <ul className="divide-y divide-stone-100">
              {pendingItems.map((item) => (
                <li key={item.id} className="py-3 first:pt-0">
                  <p className="font-semibold">
                    {item.quantity} × {item.productName}
                  </p>
                  {item.variantName && <p className="text-sm">Variant: {item.variantName}</p>}
                  {item.addons.map((addon) => (
                    <p key={addon.id} className="text-sm">
                      + {addon.addonName} ({addon.groupName})
                    </p>
                  ))}
                  {item.notes && (
                    <p className="text-sm whitespace-pre-wrap text-amber-800">
                      Item notes: {item.notes}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {!pendingItems.length && (
              <p className="text-sm text-stone-500">No new items to send.</p>
            )}
            {order.notes && (
              <p className="border-t border-stone-200 pt-3 text-sm whitespace-pre-wrap">
                Order notes: {order.notes}
              </p>
            )}
            {(order.status === "CANCELLED" || order.status === "MERGED") && (
              <p role="alert" className="text-sm text-red-600">
                Cancelled or merged orders cannot be sent to the kitchen.
              </p>
            )}
            {Boolean(order.kitchenOrders?.length) && (
              <section
                aria-label="Kitchen order history"
                className="space-y-2 border-t border-stone-200 pt-3"
              >
                <h4 className="text-sm font-semibold">Submitted kitchen orders</h4>
                {order.kitchenOrders.map((kitchenOrder) => (
                  <p key={kitchenOrder.id} className="text-sm text-stone-600">
                    {kitchenOrder.itemCount} item(s) · {kitchenOrder.printerName} ·{" "}
                    {kitchenOrder.status === "SENT"
                      ? "Sent"
                      : "Unconfirmed — check the printer and kitchen"}
                  </p>
                ))}
              </section>
            )}
          </section>
        ) : null}
        <FormField label="Kitchen printer" hint="Choose an active configured network printer.">
          <Select
            value={printerId}
            onChange={(event) => setSelectedPrinterId(event.target.value)}
            disabled={send.isPending || !activePrinters.length}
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
        {send.isSuccess && (
          <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm">
            {send.data.sent
              ? "Sent to kitchen printer. Check the device for physical output."
              : send.data.reason === "UNCONFIRMED"
                ? "Delivery is unconfirmed. These quantities will not be resent automatically. Check the printer and kitchen."
                : send.data.reason === "NO_PRINTER"
                  ? "No active printer. Items remain unsent."
                  : "No new items to send."}
          </p>
        )}
        {send.error && (
          <p role="alert" className="text-sm text-red-600">
            {send.error.message} Check the printer and kitchen. Refresh the order before another
            explicit send; do not assume the kitchen order failed.
          </p>
        )}
      </div>
    </Dialog>
  );
}
