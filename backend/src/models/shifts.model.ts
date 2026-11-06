import type { PaymentMethod, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma, type Db } from "../db.js";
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

export function toShiftDto(s: ShiftRow) {
  return {
    id: s.id,
    user: s.user,
    status: s.status,
    openingCash: toMoneyString(s.openingCash),
    closingCash: toNullableMoneyString(s.closingCash),
    expectedCash: toNullableMoneyString(s.expectedCash),
    variance: toNullableMoneyString(s.variance),
    notes: s.notes,
    openedAt: s.openedAt,
    closedAt: s.closedAt,
  };
}

/**
 * Shift summary. Expected cash in drawer = opening cash + cash payments − cash refunds
 * recorded against this shift. Card/QR/wallet totals are listed for reconciliation
 * against terminal/provider statements, since the POS does not verify them.
 */
export async function summarizeShift(shiftId: string, db: Db = prisma) {
  const [shift, payments, refunds] = await Promise.all([
    db.shift.findUniqueOrThrow({ where: { id: shiftId }, include: shiftInclude }),
    db.payment.groupBy({
      by: ["method"],
      where: { shiftId },
      _sum: { amount: true },
      _count: true,
    }),
    db.refund.groupBy({ by: ["method"], where: { shiftId }, _sum: { amount: true }, _count: true }),
  ]);
  const methods: PaymentMethod[] = ["CASH", "CARD", "QR", "WALLET", "OTHER"];
  const byMethod = methods.map((method) => {
    const p = payments.find((x) => x.method === method);
    const r = refunds.find((x) => x.method === method);
    const collected = money(p?._sum.amount);
    const refunded = money(r?._sum.amount);
    return {
      method,
      paymentCount: p?._count ?? 0,
      collected: toMoneyString(collected),
      refundCount: r?._count ?? 0,
      refunded: toMoneyString(refunded),
      net: toMoneyString(collected.minus(refunded)),
    };
  });
  const cash = byMethod.find((m) => m.method === "CASH")!;
  const expectedCash = money(shift.openingCash).plus(money(cash.net));
  const totals = byMethod.reduce(
    (acc, m) => ({
      collected: acc.collected.plus(m.collected),
      refunded: acc.refunded.plus(m.refunded),
    }),
    { collected: new Decimal(0), refunded: new Decimal(0) },
  );
  const ordersCompleted = await db.order.count({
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
