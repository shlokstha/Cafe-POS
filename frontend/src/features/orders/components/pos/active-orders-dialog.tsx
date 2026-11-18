import { ClipboardList } from "lucide-react";
import { OrderStatusBadge, OrderTypeBadge } from "@/components/common/status-badges";
import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { Dialog } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { formatTime } from "@/lib/format";
import { useActiveOrders } from "../../hooks/use-orders";

interface ActiveOrdersDialogProps {
  open: boolean;
  currentId: string | null;
  onClose: () => void;
  onOpen: (orderId: string) => void;
}

/** Open and held orders across all terminals — resume or continue any of them. */
export function ActiveOrdersDialog({ open, currentId, onClose, onOpen }: ActiveOrdersDialogProps) {
  const activeOrdersQuery = useActiveOrders();
  const { money, timeZone } = useFormatters();

  return (
    <Dialog open={open} onClose={onClose} title="Open & held orders" size="lg">
      {activeOrdersQuery.isLoading ? (
        <PageLoader />
      ) : activeOrdersQuery.error ? (
        <ErrorState error={activeOrdersQuery.error} onRetry={() => void activeOrdersQuery.refetch()} />
      ) : !activeOrdersQuery.data?.length ? (
        <EmptyState icon={<ClipboardList className="size-6" />} title="No open orders" />
      ) : (
        <ul className="divide-y divide-stone-100">
          {activeOrdersQuery.data.map((activeOrder) => (
            <li key={activeOrder.id}>
              <button
                type="button"
                onClick={() => {
                  onOpen(activeOrder.id);
                  onClose();
                }}
                aria-current={activeOrder.id === currentId || undefined}
                className="aria-[current]:bg-brand-50 flex w-full flex-wrap items-center justify-between gap-3 px-2 py-3 text-left hover:bg-stone-50"
              >
                <div>
                  <p className="font-semibold">
                    {activeOrder.orderNumber}
                    {activeOrder.table && (
                      <span className="ml-2 text-sm font-normal text-stone-500">
                        Table {activeOrder.table.name}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-stone-500">
                    {activeOrder.customerName ?? "Walk-in"} · {activeOrder.itemCount} item(s) ·{" "}
                    {formatTime(activeOrder.createdAt, timeZone)} · {activeOrder.createdBy.name}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <OrderTypeBadge type={activeOrder.type} />
                  <OrderStatusBadge status={activeOrder.status} />
                  <span className="w-24 text-right font-semibold tabular-nums">
                    {money(activeOrder.total)}
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
