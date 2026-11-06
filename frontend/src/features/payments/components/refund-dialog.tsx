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
  const refund = useRefundPayment();
  const keyRef = useRef(newIdempotencyKey());
  const refundable = payment
    ? (Number(payment.amount) - Number(payment.amountRefunded)).toFixed(2)
    : "0.00";

  const form = useForm<RefundFormValues>({
    resolver: zodResolver(refundSchema),
    defaultValues: { amount: refundable, method: payment?.method ?? "CASH", reason: "" },
  });

  useEffect(() => {
    if (payment) {
      keyRef.current = newIdempotencyKey();
      form.reset({ amount: refundable, method: payment.method, reason: "" });
    }
  }, [payment, refundable, form]);

  const submit = form.handleSubmit((values) => {
    if (!payment) return;
    if (Number(values.amount) > Number(refundable)) {
      form.setError("amount", { message: `Cannot exceed ${money(refundable)}` });
      return;
    }
    refund.mutate(
      { paymentId: payment.id, body: { ...values, idempotencyKey: keyRef.current } },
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
          ? `${PAYMENT_METHOD_LABEL[payment.method]} payment of ${money(payment.amount)}${payment.orderNumber ? ` · ${payment.orderNumber}` : ""}. Refundable: ${money(refundable)}`
          : undefined
      }
      size="sm"
      dismissible={!refund.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={refund.isPending}>
            Cancel
          </Button>
          <Button variant="danger" type="submit" form="refund-form" loading={refund.isPending}>
            Issue refund
          </Button>
        </>
      }
    >
      <form id="refund-form" onSubmit={submit} className="space-y-4" noValidate>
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
          hint="Cash refunds are taken from your open shift's drawer."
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
