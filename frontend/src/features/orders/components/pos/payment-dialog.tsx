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

const isPositivePaymentAmount = (amountInput: string) => /^\d{1,10}(\.\d{1,2})?$/.test(amountInput) && Number(amountInput) > 0;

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
  const queryClient = useQueryClient();
  const recordPaymentMutation = useRecordPayment<OrderDetail>();
  const currentShiftQuery = useCurrentShift(open);
  const idempotencyKeyRef = useRef(newIdempotencyKey());
  const enabledPaymentMethods = settings?.enabledPaymentMethods ?? ["CASH"];

  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [amount, setAmount] = useState("");
  const [tendered, setTendered] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lastChange, setLastChange] = useState<string | null>(null);
  const [isShiftDialogOpen, setIsShiftDialogOpen] = useState(false);

  const balanceDue = Number(order?.balanceDue ?? 0);

  useEffect(() => {
    if (open && order) {
      idempotencyKeyRef.current = newIdempotencyKey();
      setMethod(enabledPaymentMethods.includes("CASH") ? "CASH" : enabledPaymentMethods[0]!);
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
  const tenderedAmount = Number(tendered);
  const cashAppliedAmount = isPositivePaymentAmount(tendered) ? Math.min(tenderedAmount, balanceDue) : 0;
  const change = isPositivePaymentAmount(tendered) ? Math.max(0, tenderedAmount - balanceDue) : 0;
  const appliedAmount = isCash ? cashAppliedAmount : isPositivePaymentAmount(amount) ? Number(amount) : 0;
  const exceedsBalanceDue = !isCash && appliedAmount > balanceDue + 1e-9;
  const needsShift = isCash && !currentShiftQuery.isLoading && !currentShiftQuery.data;
  const canSubmit = appliedAmount > 0 && !exceedsBalanceDue && !needsShift;

  const quickCashAmounts = Array.from(
    new Set([
      balanceDue,
      Math.ceil(balanceDue / 100) * 100,
      Math.ceil(balanceDue / 500) * 500,
      Math.ceil(balanceDue / 1000) * 1000,
    ]),
  )
    .filter((cashAmount) => cashAmount >= balanceDue && cashAmount > 0)
    .slice(0, 4);

  const recordPayment = () => {
    setError(null);
    recordPaymentMutation.mutate(
      {
        orderId: order.id,
        body: {
          method,
          amount: appliedAmount.toFixed(2),
          tenderedAmount: isCash ? tenderedAmount.toFixed(2) : null,
          reference: isCash ? null : reference.trim() || null,
          idempotencyKey: idempotencyKeyRef.current,
        },
      },
      {
        onSuccess: (updatedOrder) => {
          queryClient.setQueryData(orderKeys.detail(updatedOrder.id), updatedOrder);
          idempotencyKeyRef.current = newIdempotencyKey();
          const lastPayment = updatedOrder.payments.at(-1);
          const recordedChange = lastPayment && Number(lastPayment.changeAmount) > 0 ? lastPayment.changeAmount : null;
          if (updatedOrder.status === "COMPLETED") {
            onCompleted(updatedOrder, recordedChange);
            return;
          }
          setLastChange(recordedChange);
          setAmount(updatedOrder.balanceDue);
          setTendered("");
          setReference("");
        },
        onError: (error) => setError(error.message),
      },
    );
  };

  return (
    <>
      <Dialog
        open={open && !isShiftDialogOpen}
        onClose={onClose}
        title={`Take payment · ${order.orderNumber}`}
        size="lg"
        dismissible={!recordPaymentMutation.isPending}
      >
        <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
          <div className="space-y-5">
            <div
              role="radiogroup"
              aria-label="Payment method"
              className="grid grid-cols-3 gap-2 sm:grid-cols-5"
            >
              {enabledPaymentMethods.map((paymentMethod) => {
                const PaymentMethodIcon = METHOD_ICON[paymentMethod];
                return (
                  <button
                    key={paymentMethod}
                    type="button"
                    role="radio"
                    aria-checked={method === paymentMethod}
                    onClick={() => {
                      setMethod(paymentMethod);
                      setError(null);
                    }}
                    className={cn(
                      "flex h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 text-sm font-medium",
                      method === paymentMethod
                        ? "border-brand-600 bg-brand-50 text-brand-800"
                        : "border-stone-200 hover:border-stone-300",
                    )}
                  >
                    <PaymentMethodIcon className="size-5" aria-hidden />
                    {PAYMENT_METHOD_LABEL[paymentMethod]}
                  </button>
                );
              })}
            </div>

            {isCash ? (
              <div className="space-y-3">
                <FormField
                  label="Cash received"
                  hint={
                    tendered && !isPositivePaymentAmount(tendered)
                      ? undefined
                      : "Less than the balance records a partial payment."
                  }
                >
                  <MoneyInput
                    prefix={symbol}
                    value={tendered}
                    onChange={(event) => setTendered(event.target.value)}
                    autoFocus
                    className="h-12 text-lg"
                  />
                </FormField>
                <div className="flex flex-wrap gap-2">
                  {quickCashAmounts.map((cashAmount) => (
                    <Button key={cashAmount} variant="outline" onClick={() => setTendered(cashAmount.toFixed(2))}>
                      {cashAmount === balanceDue ? "Exact" : money(cashAmount)}
                    </Button>
                  ))}
                </div>
                {needsShift && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800"
                  >
                    Open a cash shift before accepting cash.
                    <Button size="sm" variant="secondary" onClick={() => setIsShiftDialogOpen(true)}>
                      Open shift
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Amount"
                  error={exceedsBalanceDue ? `Cannot exceed ${money(balanceDue)}` : undefined}
                  hint="Less than the balance records a split payment."
                >
                  <MoneyInput
                    prefix={symbol}
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className="h-12 text-lg"
                  />
                </FormField>
                <FormField label="Reference" hint="Slip / transaction no. (optional)">
                  <Input
                    value={reference}
                    onChange={(event) => setReference(event.target.value)}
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
              loading={recordPaymentMutation.isPending}
              onClick={recordPayment}
            >
              Record {money(appliedAmount)} {PAYMENT_METHOD_LABEL[method].toLowerCase()}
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
                  {order.payments.map((payment) => (
                    <li key={payment.id} className="flex justify-between">
                      <span>{PAYMENT_METHOD_LABEL[payment.method]}</span>
                      <span>{money(payment.amount)}</span>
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
      <OpenShiftDialog open={isShiftDialogOpen} onClose={() => setIsShiftDialogOpen(false)} />
    </>
  );
}
