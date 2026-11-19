import { useState } from "react";
import {
  ArrowUpRight,
  ClipboardList,
  Clock3,
  Layers3,
  Search,
  ShoppingBag,
  Truck,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";
import {
  OrderStatusBadge,
  OrderTypeBadge,
  PaymentStatusBadge,
} from "@/components/common/status-badges";
import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { Button, Dialog, Input } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useActiveOrders } from "../../hooks/use-orders";

interface ActiveOrdersDialogProps {
  open: boolean;
  currentId: string | null;
  onClose: () => void;
  onOpen: (orderId: string) => void;
  initialStatus?: "all" | "OPEN" | "HELD";
}

/** Open and held orders across all terminals — resume or continue any of them. */
export function ActiveOrdersDialog({
  open,
  currentId,
  onClose,
  onOpen,
  initialStatus = "all",
}: ActiveOrdersDialogProps) {
  const activeOrdersQuery = useActiveOrders();
  const { money, timeZone } = useFormatters();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "OPEN" | "HELD">(initialStatus);
  const orders = activeOrdersQuery.data ?? [];
  const normalizedSearch = search.trim().toLowerCase();
  const visibleOrders = orders.filter(
    (order) =>
      (status === "all" || order.status === status) &&
      (!normalizedSearch ||
        [
          order.orderNumber,
          order.table?.name,
          order.table?.section,
          order.customerName,
          order.customer?.name,
          order.createdBy.name,
        ].some((value) => value?.toLowerCase().includes(normalizedSearch))),
  );
  const filters = [
    { value: "all", label: "All tickets", count: orders.length },
    {
      value: "OPEN",
      label: "Open",
      count: orders.filter((order) => order.status === "OPEN").length,
    },
    {
      value: "HELD",
      label: "Held",
      count: orders.filter((order) => order.status === "HELD").length,
    },
  ] as const;
  const closeDialog = () => {
    setSearch("");
    setStatus("all");
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={closeDialog}
      title={
        <span className="flex items-center gap-3">
          <span className="bg-brand-800 flex size-11 shrink-0 items-center justify-center rounded-xl text-[#e4bd7b]">
            <ClipboardList className="size-5" aria-hidden />
          </span>
          <span className="text-brand-800 text-xl font-semibold tracking-tight">
            Open & held orders
          </span>
        </span>
      }
      description="Find a ticket and continue where you left off."
      size="xl"
      className="bg-stone-50"
    >
      {activeOrdersQuery.isLoading ? (
        <PageLoader />
      ) : activeOrdersQuery.error ? (
        <ErrorState
          error={activeOrdersQuery.error}
          onRetry={() => void activeOrdersQuery.refetch()}
        />
      ) : !activeOrdersQuery.data?.length ? (
        <EmptyState
          icon={<ClipboardList className="size-6" />}
          title="All caught up"
          description="No open or held orders right now. New tickets will appear here."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1 basis-56">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400"
                aria-hidden
              />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                type="search"
                placeholder="Search ticket, table, floor, customer or staff…"
                aria-label="Search open orders"
                className="h-11 rounded-xl bg-white pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter order status">
              {filters.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={status === filter.value}
                  onClick={() => setStatus(filter.value)}
                  className={cn(
                    "flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors",
                    status === filter.value
                      ? "border-brand-800 bg-brand-800 text-white"
                      : "hover:bg-brand-50 border-stone-200 bg-white text-stone-600",
                  )}
                >
                  {filter.label}
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 text-xs tabular-nums",
                      status === filter.value
                        ? "bg-white/15 text-white"
                        : "bg-stone-100 text-stone-500",
                    )}
                  >
                    {filter.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <p
            className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500"
            aria-live="polite"
          >
            <span>
              {visibleOrders.length} of {orders.length} tickets
            </span>
            <span className="flex items-center gap-1.5">
              <span className="bg-brand-500 size-1.5 rounded-full" aria-hidden />
              Refreshes automatically
            </span>
          </p>
          {visibleOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-5 text-center">
              <EmptyState
                icon={<Search className="size-6" />}
                title="No matching tickets"
                description="Try another search or show all order statuses."
              />
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setStatus("all");
                }}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Open order tickets">
              {visibleOrders.map((activeOrder) => {
                const isCurrent = activeOrder.id === currentId;
                const OrderIcon =
                  activeOrder.type === "DINE_IN"
                    ? UtensilsCrossed
                    : activeOrder.type === "TAKEAWAY"
                      ? ShoppingBag
                      : Truck;
                const customerName =
                  activeOrder.customerName ?? activeOrder.customer?.name ?? "Walk-in";
                const locationLabel = activeOrder.table
                  ? `Table ${activeOrder.table.name}`
                  : activeOrder.type === "TAKEAWAY"
                    ? "Takeaway pickup"
                    : activeOrder.type === "DELIVERY"
                      ? "Delivery order"
                      : "No table assigned";
                return (
                  <li key={activeOrder.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        onOpen(activeOrder.id);
                        closeDialog();
                      }}
                      aria-current={activeOrder.id === currentId || undefined}
                      className={cn(
                        "cafe-card group hover:border-brand-500 flex h-full w-full flex-col rounded-2xl border bg-white p-3.5 text-left transition-colors",
                        isCurrent ? "border-brand-500 ring-brand-200 ring-1" : "border-stone-200",
                      )}
                    >
                      <span className="mb-2 flex w-full items-start gap-2.5">
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-xl",
                            activeOrder.status === "HELD"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-brand-50 text-brand-700",
                          )}
                        >
                          <OrderIcon className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          {activeOrder.table && (
                            <span className="mb-0.5 block text-[11px] break-words text-stone-500">
                              {activeOrder.orderNumber}
                            </span>
                          )}
                          <span className="block text-lg font-semibold break-words text-stone-900">
                            {activeOrder.table ? locationLabel : activeOrder.orderNumber}
                          </span>
                          {!activeOrder.table && (
                            <span className="mt-0.5 block text-xs text-stone-500">
                              {locationLabel}
                            </span>
                          )}
                          {activeOrder.table && (
                            <span className="text-brand-700 mt-1 flex items-start gap-1 text-xs">
                              <Layers3 className="mt-0.5 size-3 shrink-0" aria-hidden />
                              <span className="break-words">
                                {activeOrder.table.section ?? "Unassigned floor"}
                              </span>
                            </span>
                          )}
                        </span>
                        {isCurrent && (
                          <span className="bg-brand-100 text-brand-800 shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold">
                            Current
                          </span>
                        )}
                      </span>
                      <span className="mb-2 flex flex-wrap gap-1.5">
                        <OrderTypeBadge type={activeOrder.type} />
                        <OrderStatusBadge status={activeOrder.status} />
                        <PaymentStatusBadge status={activeOrder.paymentStatus} />
                      </span>
                      <span className="mb-2 flex w-full items-center gap-2 text-sm text-stone-600">
                        <UserRound className="size-4 shrink-0 text-stone-400" aria-hidden />
                        <span className="truncate" title={customerName}>
                          {customerName}
                        </span>
                        <span className="ml-auto shrink-0 text-xs text-stone-500">
                          {activeOrder.itemCount} item(s)
                        </span>
                      </span>
                      <span className="mb-3 flex w-full items-center gap-1.5 text-[11px] text-stone-500">
                        <Clock3 className="size-3.5 shrink-0" aria-hidden />
                        <time dateTime={activeOrder.createdAt}>
                          {formatTime(activeOrder.createdAt, timeZone)}
                        </time>
                        <span aria-hidden>·</span>
                        <span className="truncate" title={activeOrder.createdBy.name}>
                          {activeOrder.createdBy.name}
                        </span>
                      </span>
                      <span className="mt-auto flex w-full items-end justify-between gap-3 border-t border-dashed border-stone-200 pt-2.5">
                        <span className="min-w-0">
                          <span className="mb-0.5 block text-[10px] font-semibold tracking-wider text-stone-500 uppercase">
                            Order total
                          </span>
                          <span className="text-brand-800 block text-lg font-semibold break-words tabular-nums">
                            {money(activeOrder.total)}
                          </span>
                          {Number(activeOrder.amountPaid) > 0 && (
                            <span className="mt-0.5 block text-xs text-stone-500">
                              Due {money(activeOrder.balanceDue)}
                            </span>
                          )}
                        </span>
                        <span className="bg-brand-50 text-brand-700 group-hover:bg-brand-700 flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors group-hover:text-white">
                          Continue
                          <ArrowUpRight className="size-4" aria-hidden />
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Dialog>
  );
}
