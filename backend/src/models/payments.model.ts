import type { Prisma } from "@prisma/client";
import { z } from "zod";
import type { TransactionClient } from "../db.js";
import { toMoneyString, toNullableMoneyString } from "../lib/money.js";
import {
  dateOnly,
  listQuerySchema,
  moneySchema,
  optionalText,
  paymentMethodSchema,
  positiveMoneySchema,
} from "../lib/validation.js";

const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8, "Missing idempotency key")
  .max(80)
  .regex(/^[A-Za-z0-9_-]+$/, "Invalid idempotency key");

export const recordPaymentSchema = z
  .object({
    method: paymentMethodSchema,
    /** Amount applied to the order (cannot exceed the balance due). */
    amount: positiveMoneySchema,
    /** Cash handed over; change = tendered − amount. Cash only. */
    tenderedAmount: moneySchema.optional().nullable(),
    reference: optionalText(120),
    idempotencyKey: idempotencyKeySchema,
  })
  .superRefine((paymentInput, validationContext) => {
    if (paymentInput.method !== "CASH" && paymentInput.tenderedAmount) {
      validationContext.addIssue({
        code: "custom",
        path: ["tenderedAmount"],
        message: "Tendered amount applies to cash only",
      });
    }
    if (paymentInput.tenderedAmount && Number(paymentInput.tenderedAmount) < Number(paymentInput.amount)) {
      validationContext.addIssue({
        code: "custom",
        path: ["tenderedAmount"],
        message: "Tendered amount is less than the payment",
      });
    }
  });
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

export const refundSchema = z.object({
  amount: positiveMoneySchema,
  /** Defaults to the original payment method. */
  method: paymentMethodSchema.optional(),
  reason: z.string().trim().min(3, "Give a reason for the refund").max(300),
  idempotencyKey: idempotencyKeySchema,
});
export type RefundInput = z.infer<typeof refundSchema>;

export const paymentListQuerySchema = listQuerySchema(
  ["createdAt", "amount", "method"],
  "createdAt",
  "desc",
).extend({
  method: paymentMethodSchema.optional(),
  receivedById: z.uuid().optional(),
  shiftId: z.uuid().optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
});
export type PaymentListQuery = z.infer<typeof paymentListQuerySchema>;

/** Dates refer to refund creation, independently of the original payment date. */
export const refundListQuerySchema = listQuerySchema(
  ["createdAt", "amount", "method"],
  "createdAt",
  "desc",
).extend({
  method: paymentMethodSchema.optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
});
export type RefundListQuery = z.infer<typeof refundListQuerySchema>;

export const refundListSelect = {
  id: true,
  amount: true,
  method: true,
  reason: true,
  createdAt: true,
  issuedBy: { select: { id: true, name: true } },
  payment: {
    select: {
      id: true,
      amount: true,
      amountRefunded: true,
      method: true,
      order: { select: { id: true, orderNumber: true, type: true, status: true } },
    },
  },
} satisfies Prisma.RefundSelect;

type RefundListRow = Prisma.RefundGetPayload<{ select: typeof refundListSelect }>;

export function toRefundDto(refund: RefundListRow) {
  return {
    ...refund,
    amount: toMoneyString(refund.amount),
    payment: {
      ...refund.payment,
      amount: toMoneyString(refund.payment.amount),
      amountRefunded: toMoneyString(refund.payment.amountRefunded),
    },
  };
}

// ─── DTO ─────────────────────────────────────────────────────────────────────

export const paymentListInclude = {
  order: { select: { id: true, orderNumber: true, type: true, status: true } },
  receivedBy: { select: { id: true, name: true } },
  refunds: { select: { id: true, amount: true, method: true, reason: true, createdAt: true } },
} satisfies Prisma.PaymentInclude;

export type PaymentListRow = Prisma.PaymentGetPayload<{ include: typeof paymentListInclude }>;

export function toPaymentDto(payment: PaymentListRow) {
  return {
    id: payment.id,
    order: payment.order,
    method: payment.method,
    amount: toMoneyString(payment.amount),
    tenderedAmount: toNullableMoneyString(payment.tenderedAmount),
    changeAmount: toMoneyString(payment.changeAmount),
    reference: payment.reference,
    amountRefunded: toMoneyString(payment.amountRefunded),
    refundable: toMoneyString(payment.amount.minus(payment.amountRefunded)),
    receivedBy: payment.receivedBy,
    shiftId: payment.shiftId,
    refunds: payment.refunds.map((refund) => ({ ...refund, amount: toMoneyString(refund.amount) })),
    /** Recording a card/QR/wallet payment does not verify it with a provider. */
    verified: false,
    createdAt: payment.createdAt,
  };
}

/** The caller's open cash shift, if any; payments and refunds are attributed to it. */
export async function findOpenShiftId(transaction: TransactionClient, userId: string) {
  const shift = await transaction.shift.findFirst({
    where: { userId, status: "OPEN" },
    select: { id: true },
  });
  return shift?.id ?? null;
}
