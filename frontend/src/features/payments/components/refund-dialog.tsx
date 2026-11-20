import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, MoneyInput, applyServerErrors } from "@/components/forms";
import { Button, Dialog, Select, Textarea } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { PAYMENT_METHOD_LABEL } from "@/lib/format";
import { newIdempotencyKey } from "@/lib/id";
import { useRefundPayment } from "../hooks/use-payments";
import { refundSchema, type RefundFormValues } from "../schemas/payment-schema";
import type { RefundablePayment } from "../types/payment.types";

interface RefundDialogProps {
  payment: RefundablePayment | null;
  onClose: () => void;
}

/** Issues a full or partial refund against one payment. Requires payments:refund on the server. */
export function RefundDialog({ payment, onClose }: RefundDialogProps) {
  const { money, symbol } = useFormatters();
  const refundPaymentMutation = useRefundPayment();
  const refundIdempotencyKeyRef = useRef(newIdempotencyKey());
  const refundableAmount = payment
    ? (Number(payment.amount) - Number(payment.amountRefunded)).toFixed(2)
    : "0.00";

  const form = useForm<RefundFormValues>({
    resolver: zodResolver(refundSchema),
    defaultValues: { amount: refundableAmount, method: payment?.method ?? "CASH", reason: "" },
  });

  useEffect(() => {
    if (payment) {
      refundIdempotencyKeyRef.current = newIdempotencyKey();
      form.reset({ amount: refundableAmount, method: payment.method, reason: "" });
    }
  }, [payment, refundableAmount, form]);

  const handleRefundSubmit = form.handleSubmit((values) => {
    if (!payment) return;
    if (Number(values.amount) > Number(refundableAmount)) {
      form.setError("amount", { message: `Cannot exceed ${money(refundableAmount)}` });
      return;
    }
    refundPaymentMutation.mutate(
      { paymentId: payment.id, body: { ...values, idempotencyKey: refundIdempotencyKeyRef.current } },
      {
        onSuccess: onClose,
        onError: (err) => {
          if (!applyServerErrors(err, form.setError))
            form.setError("root", { message: err.message });
        },
      },
    );
  });

  const { errors } = form.formState;
  return (
    <Dialog
      open={Boolean(payment)}
      onClose={onClose}
      title="Refund payment"
      description={
        payment
          ? `${PAYMENT_METHOD_LABEL[payment.method]} payment of ${money(payment.amount)}${payment.orderNumber ? ` · ${payment.orderNumber}` : ""}. Refundable: ${money(refundableAmount)}`
          : undefined
      }
      size="sm"
      dismissible={!refundPaymentMutation.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={refundPaymentMutation.isPending}>
            Cancel
          </Button>
          <Button variant="danger" type="submit" form="refund-form" loading={refundPaymentMutation.isPending}>
            Issue refund
          </Button>
        </>
      }
    >
      <form id="refund-form" onSubmit={handleRefundSubmit} className="space-y-4" noValidate>
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <FormField label="Amount" error={errors.amount?.message} required>
          <MoneyInput prefix={symbol} {...form.register("amount")} />
        </FormField>
        <FormField
          label="Refund method"
          error={errors.method?.message}
          hint="Cash refunds require an open shift and are taken from its drawer. Noncash refunds are recorded only, not verified with a provider."
        >
          <Select {...form.register("method")}>
            {Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Reason" error={errors.reason?.message} required>
          <Textarea {...form.register("reason")} placeholder="e.g. Wrong item served" />
        </FormField>
      </form>
    </Dialog>
  );
}
