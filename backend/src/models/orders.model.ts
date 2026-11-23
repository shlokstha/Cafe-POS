import { Prisma, type Order, type OrderItem, type OrderType } from "@prisma/client";
import { z } from "zod";
import type { DatabaseClient, TransactionClient } from "../db.js";
import { ApiError } from "../lib/http.js";
import { money, toMoneyString, toNullableMoneyString } from "../lib/money.js";
import { calculateOrderTotals, derivePaymentStatus } from "../lib/order-math.js";
import {
  dateOnly,
  listQuerySchema,
  moneySchema,
  optionalText,
  orderTypeSchema,
} from "../lib/validation.js";
import { getSettings } from "./settings.model.js";

// ─── Request schemas ─────────────────────────────────────────────────────────

const orderType = orderTypeSchema;
const orderStatus = z.enum(["OPEN", "HELD", "COMPLETED", "CANCELLED", "MERGED"]);
const paymentStatus = z.enum([
  "UNPAID",
  "PARTIALLY_PAID",
  "PAID",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
]);

/** Only ids, quantities and notes are accepted — prices always come from the database. */
export const orderItemSchema = z.object({
  productId: z.uuid("Invalid product"),
  variantId: z.uuid().nullable().optional(),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1").max(999),
  notes: optionalText(300),
  addons: z
    .array(z.object({ addonGroupId: z.uuid(), addonId: z.uuid() }))
    .max(50)
    .default([]),
});
export type OrderItemInput = z.infer<typeof orderItemSchema>;

export const discountSchema = z
  .object({
    type: z.enum(["PERCENTAGE", "FIXED"]),
    value: moneySchema,
    reason: optionalText(200),
  })
  .refine((discount) => discount.type !== "PERCENTAGE" || Number(discount.value) <= 100, {
    path: ["value"],
    message: "Percentage cannot exceed 100",
  });
export type DiscountInput = z.infer<typeof discountSchema>;

const orderHeaderFields = {
  tableId: z.uuid().nullable().optional(),
  customerId: z.uuid().nullable().optional(),
  customerName: optionalText(120),
  customerPhone: optionalText(30),
  deliveryAddress: optionalText(500),
  deliveryFee: moneySchema.optional(),
  guestCount: z.coerce.number().int().min(1).max(500).nullable().optional(),
  notes: optionalText(500),
};

export const createOrderSchema = z
  .object({
    type: orderType,
    ...orderHeaderFields,
    items: z.array(orderItemSchema).min(1, "Add at least one item").max(200),
    discount: discountSchema.nullable().optional(),
    /** Park the order immediately (e.g. customer will pay later). */
    hold: z.boolean().default(false),
  })
  .superRefine((orderInput, validationContext) => {
    if (orderInput.type === "DINE_IN" && !orderInput.tableId) {
      validationContext.addIssue({
        code: "custom",
        path: ["tableId"],
        message: "Select a table for dine-in orders",
      });
    }
    if (orderInput.type !== "DINE_IN" && orderInput.tableId) {
      validationContext.addIssue({
        code: "custom",
        path: ["tableId"],
        message: "Only dine-in orders can have a table",
      });
    }
    if (orderInput.type === "DELIVERY") {
      if (!orderInput.deliveryAddress)
        validationContext.addIssue({
          code: "custom",
          path: ["deliveryAddress"],
          message: "Delivery address is required",
        });
      if (!orderInput.customerPhone && !orderInput.customerId) {
        validationContext.addIssue({
          code: "custom",
          path: ["customerPhone"],
          message: "A contact phone or customer is required for delivery",
        });
      }
    }
  });
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

/** Price a draft cart without saving it (POS preview). */
export const quoteOrderSchema = z.object({
  type: orderType,
  items: z.array(orderItemSchema).max(200).default([]),
  discount: discountSchema.nullable().optional(),
  deliveryFee: moneySchema.optional(),
});
export type QuoteOrderInput = z.infer<typeof quoteOrderSchema>;

export const updateOrderSchema = z
  .object(orderHeaderFields)
  .omit({ tableId: true })
  .refine(
    (orderChanges) => Object.keys(orderChanges).length > 0,
    "Provide at least one field to update",
  );
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;

export const addItemsSchema = z.object({ items: z.array(orderItemSchema).min(1).max(100) });
export type AddItemsInput = z.infer<typeof addItemsSchema>;

/** Full customization is required; reserved lines allow quantity-only edits at saved prices. */
export const updateItemSchema = orderItemSchema.omit({ productId: true });
export type UpdateItemInput = z.infer<typeof updateItemSchema>;

export const itemParamsSchema = z.object({ id: z.uuid(), itemId: z.uuid() });

export const setDiscountSchema = z.object({ discount: discountSchema.nullable() });
export type SetDiscountInput = z.infer<typeof setDiscountSchema>;

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(3, "Give a reason for cancelling").max(300),
});
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;

export const transferTableSchema = z.object({ tableId: z.uuid("Choose a table") });
export type TransferTableInput = z.infer<typeof transferTableSchema>;

export const mergeOrderSchema = z.object({ sourceOrderId: z.uuid("Choose an order to merge") });
export type MergeOrderInput = z.infer<typeof mergeOrderSchema>;

export const moveItemsSchema = z.object({
  targetOrderId: z.uuid("Choose a target order"),
  items: z
    .array(z.object({ itemId: z.uuid(), quantity: z.coerce.number().int().min(1) }))
    .min(1, "Select at least one item"),
});
export type MoveItemsInput = z.infer<typeof moveItemsSchema>;

export const orderListQuerySchema = listQuerySchema(
  ["createdAt", "orderNumber", "total", "completedAt"],
  "createdAt",
  "desc",
).extend({
  status: z
    .union([orderStatus, z.string().transform((statusList) => statusList.split(","))])
    .pipe(z.union([orderStatus, z.array(orderStatus)]))
    .optional(),
  type: orderType.optional(),
  paymentStatus: paymentStatus.optional(),
  tableId: z.uuid().optional(),
  customerId: z.uuid().optional(),
  createdById: z.uuid().optional(),
  /** Business-day range (YYYY-MM-DD) in the configured time zone. */
  from: dateOnly.optional(),
  to: dateOnly.optional(),
});
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

/** Dates refer to order creation, not to when a discount was applied. */
export const discountListQuerySchema = listQuerySchema(
  ["createdAt", "discountAmount", "total"],
  "createdAt",
  "desc",
).extend({
  status: orderStatus.optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
});
export type DiscountListQuery = z.infer<typeof discountListQuerySchema>;

export const discountOrderSelect = {
  id: true,
  orderNumber: true,
  type: true,
  status: true,
  paymentStatus: true,
  subtotal: true,
  discountType: true,
  discountValue: true,
  discountAmount: true,
  discountReason: true,
  total: true,
  amountPaid: true,
  createdBy: { select: { id: true, name: true } },
  createdAt: true,
  completedAt: true,
} satisfies Prisma.OrderSelect;

type DiscountOrderRow = Prisma.OrderGetPayload<{ select: typeof discountOrderSelect }>;

export function toDiscountOrderDto(order: DiscountOrderRow) {
  return {
    ...order,
    subtotal: toMoneyString(order.subtotal),
    discountValue: toNullableMoneyString(order.discountValue),
    discountAmount: toMoneyString(order.discountAmount),
    total: toMoneyString(order.total),
    amountPaid: toMoneyString(order.amountPaid),
  };
}

// ─── Data access ─────────────────────────────────────────────────────────────

export const orderDetailInclude = {
  kitchenOrders: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, status: true, printerName: true, createdAt: true, itemCount: true },
  },
  items: { orderBy: { createdAt: "asc" }, include: { addons: true } },
  table: { select: { id: true, name: true, section: true } },
  customer: { select: { id: true, name: true, phone: true, email: true, address: true } },
  createdBy: { select: { id: true, name: true } },
  cancelledBy: { select: { id: true, name: true } },
  payments: {
    orderBy: { createdAt: "asc" },
    include: {
      receivedBy: { select: { id: true, name: true } },
      refunds: {
        orderBy: { createdAt: "asc" },
        include: { issuedBy: { select: { id: true, name: true } } },
      },
    },
  },
  statusHistory: {
    orderBy: { createdAt: "asc" },
    include: { changedBy: { select: { id: true, name: true } } },
  },
} satisfies Prisma.OrderInclude;

type OrderDetailRow = Prisma.OrderGetPayload<{ include: typeof orderDetailInclude }>;

export const orderListInclude = {
  table: { select: { id: true, name: true, section: true } },
  customer: { select: { id: true, name: true, phone: true } },
  createdBy: { select: { id: true, name: true } },
  _count: { select: { items: true } },
} satisfies Prisma.OrderInclude;

type OrderListRow = Prisma.OrderGetPayload<{ include: typeof orderListInclude }>;

/**
 * Locks the order row for the rest of the transaction. Every mutation of an order's
 * items, totals, or payments goes through this, which serializes concurrent edits.
 */
export async function lockOrder(transaction: TransactionClient, id: string) {
  const lockedOrderRows = await transaction.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "Order" WHERE id = ${id}::uuid FOR UPDATE`;
  if (!lockedOrderRows.length) throw ApiError.notFound("Order");
  return transaction.order.findUniqueOrThrow({ where: { id }, include: { items: true } });
}

/** Atomically allocates the next order sequence number for a business day. */
export async function nextOrderSequence(transaction: TransactionClient, day: string) {
  const sequenceRows = await transaction.$queryRaw<{ value: number }[]>`
    INSERT INTO "OrderCounter" (day, value) VALUES (${day}, 1)
    ON CONFLICT (day) DO UPDATE SET value = "OrderCounter".value + 1
    RETURNING value`;
  return sequenceRows[0]!.value;
}

type LockedOrder = Order & { items: OrderItem[] };

/** Locks two orders in a stable order (by id) to avoid deadlocks between concurrent merges. */
export async function lockOrderPair(
  transaction: TransactionClient,
  firstOrderId: string,
  secondOrderId: string,
): Promise<[LockedOrder, LockedOrder]> {
  const [firstLockId, secondLockId] = [firstOrderId, secondOrderId].sort();
  const lockedOrders = new Map<string, LockedOrder>();
  lockedOrders.set(firstLockId!, await lockOrder(transaction, firstLockId!));
  lockedOrders.set(secondLockId!, await lockOrder(transaction, secondLockId!));
  return [lockedOrders.get(firstOrderId)!, lockedOrders.get(secondOrderId)!];
}

/** Recomputes and persists totals from the stored lines and the order's own rate snapshot. */
export async function recalculateOrder(transaction: TransactionClient, orderId: string) {
  const [order, settings] = await Promise.all([
    transaction.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } }),
    getSettings(transaction),
  ]);
  const totals = calculateOrderTotals({
    lines: order.items,
    discount:
      order.discountType && order.discountValue
        ? { type: order.discountType, value: order.discountValue }
        : null,
    serviceChargeRate: order.serviceChargeRate,
    taxRate: order.taxRate,
    taxOnServiceCharge: settings.taxOnServiceCharge,
    deliveryFee: order.deliveryFee,
  });
  return transaction.order.update({
    where: { id: orderId },
    data: {
      subtotal: totals.subtotal.toFixed(2),
      discountAmount: totals.discountAmount.toFixed(2),
      serviceChargeAmount: totals.serviceChargeAmount.toFixed(2),
      taxAmount: totals.taxAmount.toFixed(2),
      total: totals.total.toFixed(2),
      paymentStatus: derivePaymentStatus(totals.total, order.amountPaid, order.amountRefunded),
    },
  });
}

/** Rates are captured when the order is created, so later settings changes don't rewrite history. */
export function rateSnapshot(settings: Awaited<ReturnType<typeof getSettings>>, type: OrderType) {
  return {
    taxRate: settings.taxEnabled ? settings.taxRate : new Prisma.Decimal(0),
    serviceChargeRate:
      settings.serviceChargeEnabled && settings.serviceChargeOrderTypes.includes(type)
        ? settings.serviceChargeRate
        : new Prisma.Decimal(0),
  };
}

/** Full order DTO; used after every change so clients always get the fresh server state. */
export async function loadOrderDetail(database: DatabaseClient, id: string) {
  const order = await database.order.findUnique({ where: { id }, include: orderDetailInclude });
  if (!order) throw ApiError.notFound("Order");
  return toOrderDetailDto(order);
}

// ─── DTOs ────────────────────────────────────────────────────────────────────

function balanceDue(order: {
  total: unknown;
  amountPaid: unknown;
  amountRefunded: unknown;
  status: string;
}) {
  if (order.status === "CANCELLED" || order.status === "MERGED") return "0.00";
  const balanceDueAmount = money(order.total as string)
    .minus(money(order.amountPaid as string))
    .plus(money(order.amountRefunded as string));
  return toMoneyString(balanceDueAmount.isNegative() ? 0 : balanceDueAmount);
}

export function toOrderListDto(order: OrderListRow) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    type: order.type,
    status: order.status,
    paymentStatus: order.paymentStatus,
    table: order.table,
    customer: order.customer,
    customerName: order.customerName ?? order.customer?.name ?? null,
    itemCount: order._count.items,
    subtotal: toMoneyString(order.subtotal),
    discountAmount: toMoneyString(order.discountAmount),
    total: toMoneyString(order.total),
    amountPaid: toMoneyString(order.amountPaid),
    amountRefunded: toMoneyString(order.amountRefunded),
    balanceDue: balanceDue(order),
    createdBy: order.createdBy,
    createdAt: order.createdAt,
    completedAt: order.completedAt,
  };
}

export function toOrderDetailDto(order: OrderDetailRow) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    type: order.type,
    status: order.status,
    paymentStatus: order.paymentStatus,
    table: order.table,
    customer: order.customer,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    deliveryAddress: order.deliveryAddress,
    guestCount: order.guestCount,
    notes: order.notes,
    items: order.items.map((orderItem) => ({
      id: orderItem.id,
      productId: orderItem.productId,
      variantId: orderItem.variantId,
      productName: orderItem.productName,
      categoryName: orderItem.categoryName,
      variantName: orderItem.variantName,
      basePrice: toMoneyString(orderItem.basePrice),
      addonsPrice: toMoneyString(orderItem.addonsPrice),
      unitPrice: toMoneyString(orderItem.unitPrice),
      quantity: orderItem.quantity,
      kitchenQuantity: orderItem.kitchenQuantity,
      lineTotal: toMoneyString(orderItem.lineTotal),
      isTaxable: orderItem.isTaxable,
      notes: orderItem.notes,
      addons: orderItem.addons.map((orderItemAddon) => ({
        id: orderItemAddon.id,
        addonId: orderItemAddon.addonId,
        addonGroupId: orderItemAddon.addonGroupId,
        addonName: orderItemAddon.addonName,
        groupName: orderItemAddon.groupName,
        price: toMoneyString(orderItemAddon.price),
      })),
    })),
    subtotal: toMoneyString(order.subtotal),
    discountType: order.discountType,
    discountValue: toNullableMoneyString(order.discountValue),
    discountAmount: toMoneyString(order.discountAmount),
    discountReason: order.discountReason,
    serviceChargeRate: toMoneyString(order.serviceChargeRate),
    serviceChargeAmount: toMoneyString(order.serviceChargeAmount),
    taxRate: toMoneyString(order.taxRate),
    taxAmount: toMoneyString(order.taxAmount),
    deliveryFee: toMoneyString(order.deliveryFee),
    total: toMoneyString(order.total),
    amountPaid: toMoneyString(order.amountPaid),
    amountRefunded: toMoneyString(order.amountRefunded),
    balanceDue: balanceDue(order),
    payments: order.payments.map((payment) => ({
      id: payment.id,
      method: payment.method,
      amount: toMoneyString(payment.amount),
      tenderedAmount: toNullableMoneyString(payment.tenderedAmount),
      changeAmount: toMoneyString(payment.changeAmount),
      reference: payment.reference,
      amountRefunded: toMoneyString(payment.amountRefunded),
      receivedBy: payment.receivedBy,
      createdAt: payment.createdAt,
      refunds: payment.refunds.map((refund) => ({
        id: refund.id,
        amount: toMoneyString(refund.amount),
        method: refund.method,
        reason: refund.reason,
        issuedBy: refund.issuedBy,
        createdAt: refund.createdAt,
      })),
    })),
    statusHistory: order.statusHistory.map((statusChange) => ({
      id: statusChange.id,
      fromStatus: statusChange.fromStatus,
      toStatus: statusChange.toStatus,
      note: statusChange.note,
      changedBy: statusChange.changedBy,
      createdAt: statusChange.createdAt,
    })),
    createdBy: order.createdBy,
    cancelledBy: order.cancelledBy,
    cancelReason: order.cancelReason,
    mergedIntoId: order.mergedIntoId,
    receiptPrintCount: order.receiptPrintCount,
    kitchenOrders: order.kitchenOrders,
    heldAt: order.heldAt,
    completedAt: order.completedAt,
    cancelledAt: order.cancelledAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}
