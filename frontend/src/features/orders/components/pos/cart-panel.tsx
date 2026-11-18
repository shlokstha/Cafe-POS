import type { ReactNode } from "react";
import { Minus, Pencil, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { cn } from "@/lib/cn";

export interface CartLineView {
  key: string;
  name: string;
  variantName: string | null;
  addonNames: string[];
  notes: string | null;
  quantity: number;
  lineTotal: string | null;
}

export interface CartTotalsView {
  subtotal: string;
  discountAmount: string;
  serviceChargeRate: string;
  serviceChargeAmount: string;
  taxRate: string;
  taxAmount: string;
  deliveryFee: string;
  total: string;
  amountPaid?: string;
  balanceDue?: string;
}

interface CartPanelProps {
  header: ReactNode;
  lines: CartLineView[];
  totals: CartTotalsView | null;
  totalsLoading?: boolean;
  totalsError?: string | null;
  /** Lines cannot change (payments recorded or order closed). */
  locked?: boolean;
  busyKey?: string | null;
  taxName?: string;
  onIncrement: (key: string) => void;
  onDecrement: (key: string) => void;
  onRemove: (key: string) => void;
  onEdit: (key: string) => void;
  discountSlot?: ReactNode;
  actions: ReactNode;
}

export function CartPanel({
  header,
  lines,
  totals,
  totalsLoading,
  totalsError,
  locked,
  busyKey,
  taxName = "Tax",
  onIncrement,
  onDecrement,
  onRemove,
  onEdit,
  discountSlot,
  actions,
}: CartPanelProps) {
  const { money } = useFormatters();

  return (
    <section aria-label="Current order" className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-stone-200 px-4 py-3">{header}</div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {lines.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-stone-400">
            <ShoppingBag className="size-10" aria-hidden />
            <p className="text-sm">Tap a product to add it to the order</p>
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {lines.map((cartLine) => (
              <li key={cartLine.key} className={cn("px-4 py-3", busyKey === cartLine.key && "opacity-60")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-stone-900">
                      {cartLine.name}
                      {cartLine.variantName && <span className="text-stone-500"> · {cartLine.variantName}</span>}
                    </p>
                    {cartLine.addonNames.length > 0 && (
                      <p className="text-xs text-stone-500">+ {cartLine.addonNames.join(", ")}</p>
                    )}
                    {cartLine.notes && <p className="text-xs text-amber-700 italic">“{cartLine.notes}”</p>}
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {cartLine.lineTotal === null ? <Skeleton className="h-4 w-14" /> : money(cartLine.lineTotal)}
                  </span>
                </div>
                {!locked && (
                  <div className="mt-2 flex items-center justify-between">
                    <div
                      className="flex items-center gap-1"
                      role="group"
                      aria-label={`Quantity of ${cartLine.name}`}
                    >
                      <CartItemActionButton
                        label="Decrease quantity"
                        onClick={() => onDecrement(cartLine.key)}
                        disabled={busyKey === cartLine.key}
                      >
                        <Minus className="size-4" />
                      </CartItemActionButton>
                      <span className="w-8 text-center font-semibold tabular-nums">
                        {cartLine.quantity}
                      </span>
                      <CartItemActionButton
                        label="Increase quantity"
                        onClick={() => onIncrement(cartLine.key)}
                        disabled={busyKey === cartLine.key}
                      >
                        <Plus className="size-4" />
                      </CartItemActionButton>
                    </div>
                    <div className="flex items-center gap-1">
                      <CartItemActionButton
                        label={`Edit ${cartLine.name}`}
                        onClick={() => onEdit(cartLine.key)}
                        disabled={busyKey === cartLine.key}
                      >
                        <Pencil className="size-4" />
                      </CartItemActionButton>
                      <CartItemActionButton
                        label={`Remove ${cartLine.name}`}
                        onClick={() => onRemove(cartLine.key)}
                        disabled={busyKey === cartLine.key}
                        danger
                      >
                        <Trash2 className="size-4" />
                      </CartItemActionButton>
                    </div>
                  </div>
                )}
                {locked && <p className="mt-1 text-xs text-stone-500">Qty {cartLine.quantity}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-stone-200 bg-stone-50 px-4 py-3">
        {discountSlot}
        {lines.length > 0 && (
          <dl className="space-y-1 text-sm tabular-nums" aria-live="polite">
            {totalsError ? (
              <p role="alert" className="text-sm text-red-600">
                {totalsError}
              </p>
            ) : !totals || totalsLoading ? (
              <CartTotalsSkeleton />
            ) : (
              <>
                <CartTotalRow label="Subtotal" value={money(totals.subtotal)} />
                {Number(totals.discountAmount) > 0 && (
                  <CartTotalRow
                    label="Discount"
                    value={`− ${money(totals.discountAmount)}`}
                    tone="text-emerald-700"
                  />
                )}
                {Number(totals.serviceChargeAmount) > 0 && (
                  <CartTotalRow
                    label={`Service charge (${Number(totals.serviceChargeRate)}%)`}
                    value={money(totals.serviceChargeAmount)}
                  />
                )}
                {Number(totals.taxAmount) > 0 && (
                  <CartTotalRow
                    label={`${taxName} (${Number(totals.taxRate)}%)`}
                    value={money(totals.taxAmount)}
                  />
                )}
                {Number(totals.deliveryFee) > 0 && (
                  <CartTotalRow label="Delivery fee" value={money(totals.deliveryFee)} />
                )}
                <div className="flex items-center justify-between border-t border-stone-200 pt-2 text-lg font-semibold">
                  <dt>Total</dt>
                  <dd>{money(totals.total)}</dd>
                </div>
                {totals.amountPaid !== undefined && Number(totals.amountPaid) > 0 && (
                  <>
                    <CartTotalRow label="Paid" value={money(totals.amountPaid)} />
                    <CartTotalRow
                      label="Balance due"
                      value={money(totals.balanceDue)}
                      tone="font-semibold text-brand-700"
                    />
                  </>
                )}
              </>
            )}
          </dl>
        )}
        <div className="mt-3 grid gap-2">{actions}</div>
      </div>
    </section>
  );
}

function CartTotalRow({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className={cn("flex items-center justify-between text-stone-600", tone)}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function CartTotalsSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-6 w-full" />
    </div>
  );
}

function CartItemActionButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex size-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-40",
        danger && "text-red-600 hover:bg-red-50",
      )}
    >
      {children}
    </button>
  );
}
