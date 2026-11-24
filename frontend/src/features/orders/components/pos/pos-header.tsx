import { useState } from "react";
import { Link } from "react-router";
import {
  ClipboardList,
  Clock,
  Coffee,
  LayoutDashboard,
  LogOut,
  Pause,
  ShoppingBag,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { Button, SegmentedControl } from "@/components/ui";
import { useAuth, useLogout } from "@/features/auth";
import { OpenShiftDialog, useCurrentShift } from "@/features/payments";
import { useSettings } from "@/features/settings";
import { cn } from "@/lib/cn";
import type { OrderType } from "@/types/api";
import { useActiveOrders } from "../../hooks/use-orders";

interface PosHeaderProps {
  orderType: OrderType;
  onOrderTypeChange: (selectedOrderType: OrderType) => void;
  orderTypeLocked: boolean;
  onShowActive: () => void;
  onShowHeld?: () => void;
}

export function PosHeader({
  orderType,
  onOrderTypeChange,
  orderTypeLocked,
  onShowActive,
  onShowHeld,
}: PosHeaderProps) {
  const { user, can } = useAuth();
  const { data: settings } = useSettings();
  const businessName = settings?.businessName ?? "Café POS";
  const logoutMutation = useLogout();
  const activeOrdersQuery = useActiveOrders();
  const currentShiftQuery = useCurrentShift();
  const [isShiftDialogOpen, setIsShiftDialogOpen] = useState(false);
  const activeOrderCount = activeOrdersQuery.data?.length ?? 0;
  const heldOrderCount =
    activeOrdersQuery.data?.filter((order) => order.status === "HELD").length ?? 0;

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-stone-200 bg-stone-50 px-4 py-3 lg:px-5">
      <Link
        to={can("reports:read") ? "/" : "/orders"}
        className="flex items-center gap-2 rounded-lg pr-2"
        aria-label="Back to admin"
      >
        <span className="bg-brand-800 shrink-0 rounded-xl p-2 text-[#e4bd7b]">
          <Coffee className="size-5" />
        </span>
        <span className="hidden min-w-0 md:block">
          <span className="cafe-display block max-w-48 truncate text-xl leading-none" title={businessName}>
            {businessName}
          </span>
          <span className="mt-1 block text-[9px] tracking-[0.18em] text-stone-500 uppercase">
            Point of sale
          </span>
        </span>
      </Link>

      <SegmentedControl<OrderType>
        ariaLabel="Order type"
        size="lg"
        value={orderType}
        onChange={(selectedOrderType) => !orderTypeLocked && onOrderTypeChange(selectedOrderType)}
        className={cn(orderTypeLocked && "pointer-events-none opacity-60")}
        options={[
          { value: "DINE_IN", label: "Dine-in", icon: <UtensilsCrossed className="size-4" /> },
          { value: "TAKEAWAY", label: "Takeaway", icon: <ShoppingBag className="size-4" /> },
          { value: "DELIVERY", label: "Delivery", icon: <Truck className="size-4" /> },
        ]}
      />

      <div className="ml-auto flex flex-wrap items-center gap-2">
        {onShowHeld && (
          <Button
            variant="outline"
            onClick={onShowHeld}
            aria-label={`Hold orders (${heldOrderCount})`}
            className="border-amber-200 text-amber-800 hover:bg-amber-50"
          >
            <Pause className="size-4" />
            Hold orders
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs tabular-nums">
              {heldOrderCount}
            </span>
          </Button>
        )}
        <Button
          variant="outline"
          onClick={onShowActive}
          aria-label={`Open orders (${activeOrderCount})`}
        >
          <ClipboardList className="size-4" />
          <span className="hidden sm:inline">Open orders</span>
          {activeOrderCount > 0 && (
            <span className="bg-brand-600 rounded-full px-2 py-0.5 text-xs text-white">
              {activeOrderCount}
            </span>
          )}
        </Button>
        {currentShiftQuery.data ? (
          <Link to="/shifts">
            <Button variant="ghost" className="text-emerald-700">
              <Clock className="size-4" />
              <span className="hidden lg:inline">Shift open</span>
            </Button>
          </Link>
        ) : (
          <Button
            variant="ghost"
            className="text-amber-700"
            onClick={() => setIsShiftDialogOpen(true)}
            disabled={currentShiftQuery.isLoading}
          >
            <Clock className="size-4" />
            <span className="hidden lg:inline">Open shift</span>
          </Button>
        )}
        {can("reports:read") && (
          <Link to="/" aria-label="Dashboard">
            <Button variant="ghost" size="icon">
              <LayoutDashboard className="size-5" />
            </Button>
          </Link>
        )}
        <span className="hidden text-sm text-stone-600 xl:inline">{user?.name}</span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Sign out"
          onClick={() => logoutMutation.mutate()}
        >
          <LogOut className="size-5" />
        </Button>
      </div>
      <OpenShiftDialog open={isShiftDialogOpen} onClose={() => setIsShiftDialogOpen(false)} />
    </header>
  );
}
