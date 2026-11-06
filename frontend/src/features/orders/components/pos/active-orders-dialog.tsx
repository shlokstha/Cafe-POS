import { ClipboardList } from "lucide-react";
import { OrderStatusBadge, OrderTypeBadge } from "@/components/common/status-badges";
import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { Dialog } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { formatTime } from "@/lib/format";
import { useActiveOrders } from "../../hooks/use-orders";

interface Props {
  open: boolean;
  currentId: string | null;
  onClose: () => void;
  onOpen: (orderId: string) => void;
}

/** Open and held orders across all terminals — resume or continue any of them. */
export function ActiveOrdersDialog({ open, currentId, onClose, onOpen }: Props) {
  const active = useActiveOrders();
  const { money, timeZone } = useFormatters();

  return (
    <Dialog open={open} onClose={onClose} title="Open & held orders" size="lg">
      {active.isLoading ? (
        <PageLoader />
      ) : active.error ? (
        <ErrorState error={active.error} onRetry={() => void active.refetch()} />
      ) : !active.data?.length ? (
        <EmptyState icon={<ClipboardList className="size-6" />} title="No open orders" />
      ) : (
        <ul className="divide-y divide-stone-100">
          {active.data.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => {
                  onOpen(o.id);
                  onClose();
                }}
                aria-current={o.id === currentId || undefined}
                className="aria-[current]:bg-brand-50 flex w-full flex-wrap items-center justify-between gap-3 px-2 py-3 text-left hover:bg-stone-50"
              >
                <div>
                  <p className="font-semibold">
                    {o.orderNumber}
                    {o.table && (
                      <span className="ml-2 text-sm font-normal text-stone-500">
                        Table {o.table.name}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-stone-500">
                    {o.customerName ?? "Walk-in"} · {o.itemCount} item(s) ·{" "}
                    {formatTime(o.createdAt, timeZone)} · {o.createdBy.name}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <OrderTypeBadge type={o.type} />
                  <OrderStatusBadge status={o.status} />
                  <span className="w-24 text-right font-semibold tabular-nums">
                    {money(o.total)}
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
