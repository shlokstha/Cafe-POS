import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  currentUser,
  sendCreated,
  sendPage,
  sendSuccess,
  validBody,
  validParams,
  validQuery,
  type IdParams,
} from "../lib/http.js";
import { money } from "../lib/money.js";
import { derivePaymentStatus, netPaid, recordStatusChange } from "../lib/order-math.js";
import { zonedDay, zonedDayRange } from "../lib/time.js";
import { paginate } from "../lib/validation.js";
import { loadOrderDetail, lockOrder } from "../models/orders.model.js";
import {
  findOpenShiftId,
  paymentListInclude,
  toPaymentDto,
  type PaymentListQuery,
  type RecordPaymentInput,
  type RefundInput,
} from "../models/payments.model.js";
import { getSettings } from "../models/settings.model.js";

/*
 * Payments are recorded, not verified: card/QR/wallet payments are entered by staff and are
 * never confirmed with a provider. Every payment and refund locks its order, so concurrent
 * requests cannot over-collect or over-refund, and each one is idempotent on `idempotencyKey`.
 */

const orderDetail = (id: string) => prisma.$transaction((tx) => loadOrderDetail(tx, id));

export async function list(req: Request, res: Response) {
  const query = validQuery<PaymentListQuery>(req);
  const settings = await getSettings();
  const where: Prisma.PaymentWhereInput = {
    ...(query.method ? { method: query.method } : {}),
    ...(query.receivedById ? { receivedById: query.receivedById } : {}),
    ...(query.shiftId ? { shiftId: query.shiftId } : {}),
    ...(query.from || query.to
      ? {
          createdAt: zonedDayRange(
            query.from ?? "2000-01-01",
            query.to ?? zonedDay(new Date(), settings.timezone),
            settings.timezone,
          ),
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { order: { orderNumber: { contains: query.search, mode: "insensitive" } } },
            { reference: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [rows, total, sums] = await prisma.$transaction([
    prisma.payment.findMany({
      where,
      include: paymentListInclude,
      orderBy: { [query.sortBy]: query.sortOrder },
      ...paginate(query),
    }),
    prisma.payment.count({ where }),
    prisma.payment.aggregate({ where, _sum: { amount: true, amountRefunded: true } }),
  ]);
  // Totals for the filtered set are returned next to `meta`.
  sendPage(res, rows.map(toPaymentDto), total, query, "Payments retrieved successfully", {
    totals: {
      collected: money(sums._sum.amount).toFixed(2),
      refunded: money(sums._sum.amountRefunded).toFixed(2),
    },
  });
}

export async function listForOrder(req: Request, res: Response) {
  const rows = await prisma.payment.findMany({
    where: { orderId: validParams<IdParams>(req).id },
    include: paymentListInclude,
    orderBy: { createdAt: "asc" },
  });
  sendSuccess(res, rows.map(toPaymentDto), "Payments retrieved");
}

/** Records a payment against an order. A fully paid order completes automatically. */
export async function record(req: Request, res: Response) {
  const { id: orderId } = validParams<IdParams>(req);
  const input = validBody<RecordPaymentInput>(req);
  const user = currentUser(req);

  // A retried request returns the recorded payment instead of charging twice.
  const existing = await prisma.payment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    if (existing.orderId !== orderId) {
      throw ApiError.conflict("Idempotency key was already used for another order");
    }
    return sendSuccess(res, await orderDetail(orderId), "Payment already recorded");
  }

  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (order.status !== "OPEN" && order.status !== "HELD") {
      throw ApiError.conflict(`Cannot take payment on a ${order.status.toLowerCase()} order`);
    }
    if (!order.items.length) throw ApiError.conflict("The order has no items");

    const settings = await getSettings(tx);
    if (!settings.enabledPaymentMethods.includes(input.method)) {
      throw ApiError.unprocessable("Validation failed", [
        { field: "method", message: "This payment method is disabled" },
      ]);
    }

    const due = money(order.total).minus(netPaid(order));
    const amount = money(input.amount);
    if (due.lte(0)) throw ApiError.conflict("This order is already fully paid");
    if (amount.gt(due)) {
      throw ApiError.unprocessable("Validation failed", [
        { field: "amount", message: `Amount exceeds the balance due (${due.toFixed(2)})` },
      ]);
    }

    const shiftId = await findOpenShiftId(tx, user.id);
    if (input.method === "CASH" && !shiftId) {
      throw ApiError.conflict("Open a cash shift before accepting cash payments");
    }

    const tendered =
      input.method === "CASH" && input.tenderedAmount ? money(input.tenderedAmount) : null;
    const payment = await tx.payment.create({
      data: {
        orderId,
        method: input.method,
        amount: amount.toFixed(2),
        tenderedAmount: tendered?.toFixed(2) ?? null,
        changeAmount: tendered ? tendered.minus(amount).toFixed(2) : "0.00",
        reference: input.reference ?? null,
        idempotencyKey: input.idempotencyKey,
        receivedById: user.id,
        shiftId,
      },
    });

    const amountPaid = money(order.amountPaid).plus(amount);
    const fullyPaid = amountPaid.minus(money(order.amountRefunded)).gte(money(order.total));
    await tx.order.update({
      where: { id: orderId },
      data: {
        amountPaid: amountPaid.toFixed(2),
        paymentStatus: derivePaymentStatus(order.total, amountPaid, order.amountRefunded),
        ...(fullyPaid ? { status: "COMPLETED", completedAt: new Date(), heldAt: null } : {}),
      },
    });
    if (fullyPaid) {
      await recordStatusChange(tx, orderId, order.status, "COMPLETED", user.id, "Paid in full");
    }

    const metadata = {
      orderNumber: order.orderNumber,
      method: input.method,
      amount: amount.toFixed(2),
    };
    await audit(req, "payment.recorded", "Payment", payment.id, metadata, tx);
  });

  sendCreated(res, await orderDetail(orderId), "Payment recorded");
}

/** Refunds part or all of a payment. Requires payments:refund (checked on the route). */
export async function refund(req: Request, res: Response) {
  const { id: paymentId } = validParams<IdParams>(req);
  const input = validBody<RefundInput>(req);
  const user = currentUser(req);

  const existing = await prisma.refund.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    if (existing.paymentId !== paymentId) {
      throw ApiError.conflict("Idempotency key was already used");
    }
    const p = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    return sendSuccess(res, await orderDetail(p.orderId), "Refund already recorded");
  }

  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw ApiError.notFound("Payment");

  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, payment.orderId);
    // Re-read the payment inside the lock to get the latest refunded amount.
    const current = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const refundable = money(current.amount).minus(money(current.amountRefunded));
    const amount = money(input.amount);
    if (amount.gt(refundable)) {
      throw ApiError.unprocessable("Validation failed", [
        {
          field: "amount",
          message: `Amount exceeds the refundable balance (${refundable.toFixed(2)})`,
        },
      ]);
    }
    const method = input.method ?? current.method;
    const shiftId = await findOpenShiftId(tx, user.id);
    if (method === "CASH" && !shiftId) {
      throw ApiError.conflict("Open a cash shift before issuing cash refunds");
    }

    const created = await tx.refund.create({
      data: {
        paymentId,
        amount: amount.toFixed(2),
        method,
        reason: input.reason,
        idempotencyKey: input.idempotencyKey,
        issuedById: user.id,
        shiftId,
      },
    });
    await tx.payment.update({
      where: { id: paymentId },
      data: { amountRefunded: money(current.amountRefunded).plus(amount).toFixed(2) },
    });
    const amountRefunded = money(order.amountRefunded).plus(amount);
    await tx.order.update({
      where: { id: order.id },
      data: {
        amountRefunded: amountRefunded.toFixed(2),
        paymentStatus: derivePaymentStatus(order.total, order.amountPaid, amountRefunded),
      },
    });
    const metadata = {
      orderNumber: order.orderNumber,
      paymentId,
      amount: amount.toFixed(2),
      method,
      reason: input.reason,
    };
    await audit(req, "payment.refunded", "Refund", created.id, metadata, tx);
  });

  sendCreated(res, await orderDetail(payment.orderId), "Refund recorded");
}
