import type { ReactNode } from "react";
import { Coffee, LockKeyhole, Minus, Pencil, Plus, ReceiptText, Trash2 } from "lucide-react";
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
  const itemCount = lines.reduce((count, line) => count + line.quantity, 0);

  return (
    <section
      aria-label="Current order"
      className="pos-cart flex min-h-0 flex-1 flex-col overflow-hidden lg:rounded-[22px]"
    >
      <div className="bg-brand-800 flex shrink-0 items-center justify-between gap-3 px-4 py-2 text-white">
        <div className="flex items-center gap-2.5">
          <ReceiptText className="text-brand-200 size-5" aria-hidden />
          <span className="text-xs font-semibold tracking-[0.16em] uppercase">
            The order ticket
          </span>
        </div>
        <span className="rounded-full border border-white/20 px-2.5 py-1 text-xs tabular-nums">
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </span>
      </div>
      <div className="shrink-0 border-b border-stone-200 px-4 py-2">
        {header}
        {locked && (
          <p className="text-brand-700 mt-2 flex items-center gap-1.5 text-xs">
            <LockKeyhole className="size-3.5" aria-hidden />
            Item editing is locked for this order
          </p>
        )}
      </div>

      <div className="min-h-24 flex-1 overflow-y-auto">
        {lines.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-stone-400">
            <span className="border-brand-200 bg-brand-50 text-brand-600 mb-2 flex size-20 -rotate-6 items-center justify-center rounded-3xl border shadow-sm">
              <Coffee className="size-9" strokeWidth={1.4} aria-hidden />
            </span>
            <p className="cafe-display text-brand-800 text-2xl">A fresh start, a good cup.</p>
            <p className="text-sm text-stone-500">Tap a product to add it to the order</p>
          </div>
        ) : (
          <ul className="space-y-2.5 p-3">
            {lines.map((cartLine) => (
              <li
                key={cartLine.key}
                className={cn(
                  "rounded-2xl border border-stone-200 bg-white p-3 shadow-sm",
                  busyKey === cartLine.key && "opacity-60",
                )}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="cafe-display bg-brand-50 text-brand-700 flex size-10 shrink-0 items-center justify-center rounded-xl text-xl"
                    aria-hidden
                  >
                    {cartLine.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold break-words text-stone-900">
                      {cartLine.name}
                      {cartLine.variantName && (
                        <span className="text-stone-500"> · {cartLine.variantName}</span>
                      )}
                    </p>
                    {cartLine.addonNames.length > 0 && (
                      <p className="text-xs text-stone-500">+ {cartLine.addonNames.join(", ")}</p>
                    )}
                    {cartLine.notes && (
                      <p className="text-xs text-amber-700 italic">“{cartLine.notes}”</p>
                    )}
                  </div>
                  <span className="text-brand-800 shrink-0 text-sm font-semibold tabular-nums">
                    {cartLine.lineTotal === null ? (
                      <Skeleton className="h-4 w-14" />
                    ) : (
                      money(cartLine.lineTotal)
                    )}
                  </span>
                </div>
                {!locked && (
                  <div className="mt-2 flex items-center justify-between">
                    <div
                      className="flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 p-0.5"
                      role="group"
                      aria-label={`Quantity of ${cartLine.name}`}
                    >
                      <CartItemActionButton
                        label={`Decrease quantity of ${cartLine.name}`}
                        onClick={() => onDecrement(cartLine.key)}
                        disabled={busyKey === cartLine.key}
                      >
                        <Minus className="size-4" />
                      </CartItemActionButton>
                      <span className="w-8 text-center font-semibold tabular-nums">
                        {cartLine.quantity}
                      </span>
                      <CartItemActionButton
                        label={`Increase quantity of ${cartLine.name}`}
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
        {discountSlot && <div className="px-3 pb-3">{discountSlot}</div>}
      </div>

      <div className="pos-ticket-divider max-h-[45%] min-h-0 shrink overflow-y-auto bg-white px-4 py-3">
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
                <div className="bg-brand-800 mt-3 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-white">
                  <dt className="text-brand-100 text-xs font-medium">Order total</dt>
                  <dd className="text-2xl font-semibold tracking-tight">{money(totals.total)}</dd>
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
      </div>
      <div className="shrink-0 border-t border-stone-200 bg-white px-4 py-3">
        <div className="grid gap-2">{actions}</div>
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
        "text-brand-700 hover:bg-brand-100 flex size-9 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-40",
        danger && "text-red-600 hover:bg-red-50",
      )}
    >
      {children}
    </button>
  );
}
