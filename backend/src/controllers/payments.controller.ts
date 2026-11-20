import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  currentUser,
  sendCreatedResponse,
  sendPaginatedResponse,
  sendSuccessResponse,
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
  refundListSelect,
  toPaymentDto,
  toRefundDto,
  type PaymentListQuery,
  type RecordPaymentInput,
  type RefundInput,
  type RefundListQuery,
} from "../models/payments.model.js";
import { getSettings } from "../models/settings.model.js";

/*
 * Payments are recorded, not verified: card/QR/wallet payments are entered by staff and are
 * never confirmed with a provider. Every payment and refund locks its order, so concurrent
 * requests cannot over-collect or over-refund, and each one is idempotent on `idempotencyKey`.
 */

const loadPaymentOrderDetail = (id: string) => prisma.$transaction((transaction) => loadOrderDetail(transaction, id));

export async function listPayments(request: Request, response: Response) {
  const paymentQuery = validQuery<PaymentListQuery>(request);
  const settings = await getSettings();
  const where: Prisma.PaymentWhereInput = {
    ...(paymentQuery.method ? { method: paymentQuery.method } : {}),
    ...(paymentQuery.receivedById ? { receivedById: paymentQuery.receivedById } : {}),
    ...(paymentQuery.shiftId ? { shiftId: paymentQuery.shiftId } : {}),
    ...(paymentQuery.from || paymentQuery.to
      ? {
          createdAt: zonedDayRange(
            paymentQuery.from ?? "2000-01-01",
            paymentQuery.to ?? zonedDay(new Date(), settings.timezone),
            settings.timezone,
          ),
        }
      : {}),
    ...(paymentQuery.search
      ? {
          OR: [
            { order: { orderNumber: { contains: paymentQuery.search, mode: "insensitive" } } },
            { reference: { contains: paymentQuery.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [matchingPayments, total, paymentAmountTotals] = await prisma.$transaction([
    prisma.payment.findMany({
      where,
      include: paymentListInclude,
      orderBy: { [paymentQuery.sortBy]: paymentQuery.sortOrder },
      ...paginate(paymentQuery),
    }),
    prisma.payment.count({ where }),
    prisma.payment.aggregate({ where, _sum: { amount: true, amountRefunded: true } }),
  ]);
  // Totals for the filtered set are returned next to `meta`.
  sendPaginatedResponse(response, matchingPayments.map(toPaymentDto), total, paymentQuery, "Payments retrieved successfully", {
    totals: {
      collected: money(paymentAmountTotals._sum.amount).toFixed(2),
      refunded: money(paymentAmountTotals._sum.amountRefunded).toFixed(2),
    },
  });
}

export async function listOrderPayments(request: Request, response: Response) {
  const orderPayments = await prisma.payment.findMany({
    where: { orderId: validParams<IdParams>(request).id },
    include: paymentListInclude,
    orderBy: { createdAt: "asc" },
  });
  sendSuccessResponse(response, orderPayments.map(toPaymentDto), "Payments retrieved");
}

/** Refund-date listing; payment dates never restrict the result. */
export async function listRefunds(request: Request, response: Response) {
  const query = validQuery<RefundListQuery>(request);
  const settings = await getSettings();
  const where: Prisma.RefundWhereInput = {
    ...(query.method ? { method: query.method } : {}),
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
            { payment: { order: { orderNumber: { contains: query.search, mode: "insensitive" } } } },
            { reason: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [refunds, total, totals] = await prisma.$transaction([
    prisma.refund.findMany({
      where,
      select: refundListSelect,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { id: "desc" }],
      ...paginate(query),
    }),
    prisma.refund.count({ where }),
    prisma.refund.aggregate({ where, _sum: { amount: true } }),
  ]);
  sendPaginatedResponse(response, refunds.map(toRefundDto), total, query, "Refunds retrieved successfully", {
    totalAmount: money(totals._sum.amount).toFixed(2),
  });
}

/** Records a payment against an order. A fully paid order completes automatically. */
export async function recordPayment(request: Request, response: Response) {
  const { id: orderId } = validParams<IdParams>(request);
  const input = validBody<RecordPaymentInput>(request);
  const user = currentUser(request);

  // A retried request returns the recorded payment instead of charging twice.
  const existing = await prisma.payment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    if (existing.orderId !== orderId) {
      throw ApiError.conflict("Idempotency key was already used for another order");
    }
    return sendSuccessResponse(response, await loadPaymentOrderDetail(orderId), "Payment already recorded");
  }

  await prisma.$transaction(async (transaction) => {
    const order = await lockOrder(transaction, orderId);
    if (order.status !== "OPEN" && order.status !== "HELD") {
      throw ApiError.conflict(`Cannot take payment on a ${order.status.toLowerCase()} order`);
    }
    if (!order.items.length) throw ApiError.conflict("The order has no items");

    const settings = await getSettings(transaction);
    if (!settings.enabledPaymentMethods.includes(input.method)) {
      throw ApiError.unprocessable("Validation failed", [
        { field: "method", message: "This payment method is disabled" },
      ]);
    }

    const balanceDue = money(order.total).minus(netPaid(order));
    const amount = money(input.amount);
    if (balanceDue.lte(0)) throw ApiError.conflict("This order is already fully paid");
    if (amount.gt(balanceDue)) {
      throw ApiError.unprocessable("Validation failed", [
        { field: "amount", message: `Amount exceeds the balance due (${balanceDue.toFixed(2)})` },
      ]);
    }

    const shiftId = await findOpenShiftId(transaction, user.id);
    if (input.method === "CASH" && !shiftId) {
      throw ApiError.conflict("Open a cash shift before accepting cash payments");
    }

    const tenderedAmount =
      input.method === "CASH" && input.tenderedAmount ? money(input.tenderedAmount) : null;
    const payment = await transaction.payment.create({
      data: {
        orderId,
        method: input.method,
        amount: amount.toFixed(2),
        tenderedAmount: tenderedAmount?.toFixed(2) ?? null,
        changeAmount: tenderedAmount ? tenderedAmount.minus(amount).toFixed(2) : "0.00",
        reference: input.reference ?? null,
        idempotencyKey: input.idempotencyKey,
        receivedById: user.id,
        shiftId,
      },
    });

    const amountPaid = money(order.amountPaid).plus(amount);
    const fullyPaid = amountPaid.minus(money(order.amountRefunded)).gte(money(order.total));
    await transaction.order.update({
      where: { id: orderId },
      data: {
        amountPaid: amountPaid.toFixed(2),
        paymentStatus: derivePaymentStatus(order.total, amountPaid, order.amountRefunded),
        ...(fullyPaid ? { status: "COMPLETED", completedAt: new Date(), heldAt: null } : {}),
      },
    });
    if (fullyPaid) {
      await recordStatusChange(transaction, orderId, order.status, "COMPLETED", user.id, "Paid in full");
    }

    const metadata = {
      orderNumber: order.orderNumber,
      method: input.method,
      amount: amount.toFixed(2),
    };
    await audit(request, "payment.recorded", "Payment", payment.id, metadata, transaction);
  });

  sendCreatedResponse(response, await loadPaymentOrderDetail(orderId), "Payment recorded");
}

/** Refunds part or all of a payment. Requires payments:refund (checked on the route). */
export async function refundPayment(request: Request, response: Response) {
  const { id: paymentId } = validParams<IdParams>(request);
  const input = validBody<RefundInput>(request);
  const user = currentUser(request);

  const existing = await prisma.refund.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    if (existing.paymentId !== paymentId) {
      throw ApiError.conflict("Idempotency key was already used");
    }
    const refundedPayment = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    return sendSuccessResponse(response, await loadPaymentOrderDetail(refundedPayment.orderId), "Refund already recorded");
  }

  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw ApiError.notFound("Payment");

  await prisma.$transaction(async (transaction) => {
    const order = await lockOrder(transaction, payment.orderId);
    // Re-read the payment inside the lock to get the latest refunded amount.
    const lockedPayment = await transaction.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const refundableAmount = money(lockedPayment.amount).minus(money(lockedPayment.amountRefunded));
    const amount = money(input.amount);
    if (amount.gt(refundableAmount)) {
      throw ApiError.unprocessable("Validation failed", [
        {
          field: "amount",
          message: `Amount exceeds the refundable balance (${refundableAmount.toFixed(2)})`,
        },
      ]);
    }
    const method = input.method ?? lockedPayment.method;
    const shiftId = await findOpenShiftId(transaction, user.id);
    if (method === "CASH" && !shiftId) {
      throw ApiError.conflict("Open a cash shift before issuing cash refunds");
    }

    const createdRefund = await transaction.refund.create({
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
    await transaction.payment.update({
      where: { id: paymentId },
      data: { amountRefunded: money(lockedPayment.amountRefunded).plus(amount).toFixed(2) },
    });
    const amountRefunded = money(order.amountRefunded).plus(amount);
    await transaction.order.update({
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
    await audit(request, "payment.refunded", "Refund", createdRefund.id, metadata, transaction);
  });

  sendCreatedResponse(response, await loadPaymentOrderDetail(payment.orderId), "Refund recorded");
}
