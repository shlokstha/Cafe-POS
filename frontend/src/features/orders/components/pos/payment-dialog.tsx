import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Banknote, CreditCard, QrCode, Smartphone, Wallet } from "lucide-react";
import { FormField, MoneyInput } from "@/components/forms";
import { Button, Dialog, Input } from "@/components/ui";
import { OpenShiftDialog, useCurrentShift, useRecordPayment } from "@/features/payments";
import { useFormatters } from "@/features/settings";
import { cn } from "@/lib/cn";
import { PAYMENT_METHOD_LABEL } from "@/lib/format";
import { newIdempotencyKey } from "@/lib/id";
import type { PaymentMethod } from "@/types/api";
import { orderKeys } from "../../api/order-api";
import type { OrderDetail } from "../../types/order.types";

const METHOD_ICON: Record<PaymentMethod, typeof Banknote> = {
  CASH: Banknote,
  CARD: CreditCard,
  QR: QrCode,
  WALLET: Smartphone,
  OTHER: Wallet,
};

const isAmount = (v: string) => /^\d{1,10}(\.\d{1,2})?$/.test(v) && Number(v) > 0;

interface PaymentDialogProps {
  order: OrderDetail | null;
  open: boolean;
  onClose: () => void;
  /** Called when a payment settles the order; `change` is the cash change due, if any. */
  onCompleted: (order: OrderDetail, change: string | null) => void;
}

/**
 * Records one or more payments against an order (split payments). Each attempt carries an
 * idempotency key, so a retried request after a timeout cannot charge twice.
 */
export function PaymentDialog({ order, open, onClose, onCompleted }: PaymentDialogProps) {
  const { money, symbol, settings } = useFormatters();
  const qc = useQueryClient();
  const record = useRecordPayment<OrderDetail>();
  const shift = useCurrentShift(open);
  const keyRef = useRef(newIdempotencyKey());
  const methods = settings?.enabledPaymentMethods ?? ["CASH"];

  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [amount, setAmount] = useState("");
  const [tendered, setTendered] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lastChange, setLastChange] = useState<string | null>(null);
  const [shiftDialog, setShiftDialog] = useState(false);

  const due = Number(order?.balanceDue ?? 0);

  useEffect(() => {
    if (open && order) {
      keyRef.current = newIdempotencyKey();
      setMethod(methods.includes("CASH") ? "CASH" : methods[0]!);
      setAmount(order.balanceDue);
      setTendered("");
      setReference("");
      setError(null);
      setLastChange(null);
    }
    // Reset only when the dialog opens for an order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, order?.id]);

  if (!order) return null;

  const isCash = method === "CASH";
  const tenderedNum = Number(tendered);
  const cashApplied = isAmount(tendered) ? Math.min(tenderedNum, due) : 0;
  const change = isAmount(tendered) ? Math.max(0, tenderedNum - due) : 0;
  const applied = isCash ? cashApplied : isAmount(amount) ? Number(amount) : 0;
  const overDue = !isCash && applied > due + 1e-9;
  const needsShift = isCash && !shift.isLoading && !shift.data;
  const canSubmit = applied > 0 && !overDue && !needsShift;

  const quickCash = Array.from(
    new Set([
      due,
      Math.ceil(due / 100) * 100,
      Math.ceil(due / 500) * 500,
      Math.ceil(due / 1000) * 1000,
    ]),
  )
    .filter((v) => v >= due && v > 0)
    .slice(0, 4);

  const submit = () => {
    setError(null);
    record.mutate(
      {
        orderId: order.id,
        body: {
          method,
          amount: applied.toFixed(2),
          tenderedAmount: isCash ? tenderedNum.toFixed(2) : null,
          reference: isCash ? null : reference.trim() || null,
          idempotencyKey: keyRef.current,
        },
      },
      {
        onSuccess: (updated) => {
          qc.setQueryData(orderKeys.detail(updated.id), updated);
          keyRef.current = newIdempotencyKey();
          const last = updated.payments.at(-1);
          const change = last && Number(last.changeAmount) > 0 ? last.changeAmount : null;
          if (updated.status === "COMPLETED") {
            onCompleted(updated, change);
            return;
          }
          setLastChange(change);
          setAmount(updated.balanceDue);
          setTendered("");
          setReference("");
        },
        onError: (err) => setError(err.message),
      },
    );
  };

  return (
    <>
      <Dialog
        open={open && !shiftDialog}
        onClose={onClose}
        title={`Take payment · ${order.orderNumber}`}
        size="lg"
        dismissible={!record.isPending}
      >
        <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
          <div className="space-y-5">
            <div
              role="radiogroup"
              aria-label="Payment method"
              className="grid grid-cols-3 gap-2 sm:grid-cols-5"
            >
              {methods.map((m) => {
                const Icon = METHOD_ICON[m];
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={method === m}
                    onClick={() => {
                      setMethod(m);
                      setError(null);
                    }}
                    className={cn(
                      "flex h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 text-sm font-medium",
                      method === m
                        ? "border-brand-600 bg-brand-50 text-brand-800"
                        : "border-stone-200 hover:border-stone-300",
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                    {PAYMENT_METHOD_LABEL[m]}
                  </button>
                );
              })}
            </div>

            {isCash ? (
              <div className="space-y-3">
                <FormField
                  label="Cash received"
                  hint={
                    tendered && !isAmount(tendered)
                      ? undefined
                      : "Less than the balance records a partial payment."
                  }
                >
                  <MoneyInput
                    prefix={symbol}
                    value={tendered}
                    onChange={(e) => setTendered(e.target.value)}
                    autoFocus
                    className="h-12 text-lg"
                  />
                </FormField>
                <div className="flex flex-wrap gap-2">
                  {quickCash.map((v) => (
                    <Button key={v} variant="outline" onClick={() => setTendered(v.toFixed(2))}>
                      {v === due ? "Exact" : money(v)}
                    </Button>
                  ))}
                </div>
                {needsShift && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800"
                  >
                    Open a cash shift before accepting cash.
                    <Button size="sm" variant="secondary" onClick={() => setShiftDialog(true)}>
                      Open shift
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Amount"
                  error={overDue ? `Cannot exceed ${money(due)}` : undefined}
                  hint="Less than the balance records a split payment."
                >
                  <MoneyInput
                    prefix={symbol}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="h-12 text-lg"
                  />
                </FormField>
                <FormField label="Reference" hint="Slip / transaction no. (optional)">
                  <Input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    maxLength={120}
                    className="h-12"
                  />
                </FormField>
                <p className="text-xs text-stone-500 sm:col-span-2">
                  This records the payment only — confirm on the card terminal or wallet app first.
                  The POS does not verify it with a provider.
                </p>
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}

            <Button
              size="xl"
              className="w-full"
              variant="success"
              disabled={!canSubmit}
              loading={record.isPending}
              onClick={submit}
            >
              Record {money(applied)} {PAYMENT_METHOD_LABEL[method].toLowerCase()}
            </Button>
          </div>

          <aside className="space-y-3 rounded-xl bg-stone-50 p-4 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-stone-500">Total</span>
              <span className="font-medium">{money(order.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Paid</span>
              <span>{money(Number(order.amountPaid) - Number(order.amountRefunded))}</span>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2 text-lg font-semibold">
              <span>Balance</span>
              <span className="text-brand-700">{money(order.balanceDue)}</span>
            </div>
            {isCash && change > 0 && (
              <div
                className="flex justify-between rounded-lg bg-amber-100 px-3 py-2 font-semibold text-amber-900"
                role="status"
              >
                <span>Change</span>
                <span>{money(change)}</span>
              </div>
            )}
            {order.payments.length > 0 && (
              <div className="border-t border-stone-200 pt-2">
                <p className="mb-1 text-xs font-semibold text-stone-500 uppercase">Payments</p>
                <ul className="space-y-1">
                  {order.payments.map((p) => (
                    <li key={p.id} className="flex justify-between">
                      <span>{PAYMENT_METHOD_LABEL[p.method]}</span>
                      <span>{money(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {lastChange && (
              <p
                className="rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-800"
                role="status"
              >
                Give change: {money(lastChange)}
              </p>
            )}
          </aside>
        </div>
      </Dialog>
      <OpenShiftDialog open={shiftDialog} onClose={() => setShiftDialog(false)} />
    </>
  );
}
