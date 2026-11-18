import type { PaymentMethod, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma, type DatabaseClient } from "../db.js";
import { Decimal, money, toMoneyString, toNullableMoneyString } from "../lib/money.js";
import { listQuerySchema, moneySchema, optionalText } from "../lib/validation.js";

export const openShiftSchema = z.object({ openingCash: moneySchema, notes: optionalText(500) });
export type OpenShiftInput = z.infer<typeof openShiftSchema>;

export const closeShiftSchema = z.object({ closingCash: moneySchema, notes: optionalText(500) });
export type CloseShiftInput = z.infer<typeof closeShiftSchema>;

export const shiftListQuerySchema = listQuerySchema(
  ["openedAt", "closedAt"],
  "openedAt",
  "desc",
).extend({
  userId: z.uuid().optional(),
  status: z.enum(["OPEN", "CLOSED"]).optional(),
});
export type ShiftListQuery = z.infer<typeof shiftListQuerySchema>;

// ─── DTO & reconciliation ────────────────────────────────────────────────────

export const shiftInclude = { user: { select: { id: true, name: true } } } as const;
type ShiftRow = Prisma.ShiftGetPayload<{ include: typeof shiftInclude }>;

export function toShiftDto(shift: ShiftRow) {
  return {
    id: shift.id,
    user: shift.user,
    status: shift.status,
    openingCash: toMoneyString(shift.openingCash),
    closingCash: toNullableMoneyString(shift.closingCash),
    expectedCash: toNullableMoneyString(shift.expectedCash),
    variance: toNullableMoneyString(shift.variance),
    notes: shift.notes,
    openedAt: shift.openedAt,
    closedAt: shift.closedAt,
  };
}

/**
 * Shift summary. Expected cash in drawer = opening cash + cash payments − cash refunds
 * recorded against this shift. Card/QR/wallet totals are listed for reconciliation
 * against terminal/provider statements, since the POS does not verify them.
 */
export async function summarizeShift(shiftId: string, database: DatabaseClient = prisma) {
  const [shift, payments, refunds] = await Promise.all([
    database.shift.findUniqueOrThrow({ where: { id: shiftId }, include: shiftInclude }),
    database.payment.groupBy({
      by: ["method"],
      where: { shiftId },
      _sum: { amount: true },
      _count: true,
    }),
    database.refund.groupBy({ by: ["method"], where: { shiftId }, _sum: { amount: true }, _count: true }),
  ]);
  const methods: PaymentMethod[] = ["CASH", "CARD", "QR", "WALLET", "OTHER"];
  const byMethod = methods.map((method) => {
    const paymentTotals = payments.find((paymentTotals) => paymentTotals.method === method);
    const refundTotals = refunds.find((refundTotals) => refundTotals.method === method);
    const collected = money(paymentTotals?._sum.amount);
    const refunded = money(refundTotals?._sum.amount);
    return {
      method,
      paymentCount: paymentTotals?._count ?? 0,
      collected: toMoneyString(collected),
      refundCount: refundTotals?._count ?? 0,
      refunded: toMoneyString(refunded),
      net: toMoneyString(collected.minus(refunded)),
    };
  });
  const cash = byMethod.find((methodSummary) => methodSummary.method === "CASH")!;
  const expectedCash = money(shift.openingCash).plus(money(cash.net));
  const totals = byMethod.reduce(
    (accumulatedTotals, methodSummary) => ({
      collected: accumulatedTotals.collected.plus(methodSummary.collected),
      refunded: accumulatedTotals.refunded.plus(methodSummary.refunded),
    }),
    { collected: new Decimal(0), refunded: new Decimal(0) },
  );
  const ordersCompleted = await database.order.count({
    where: { status: "COMPLETED", payments: { some: { shiftId } } },
  });
  return {
    shift: toShiftDto(shift),
    byMethod,
    totalCollected: toMoneyString(totals.collected),
    totalRefunded: toMoneyString(totals.refunded),
    netCollected: toMoneyString(totals.collected.minus(totals.refunded)),
    expectedCash: toMoneyString(expectedCash),
    ordersCompleted,
  };
}
