import { Prisma, type Order, type OrderItem, type OrderType } from "@prisma/client";
import { z } from "zod";
import type { Tx } from "../db.js";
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
  .refine((d) => d.type !== "PERCENTAGE" || Number(d.value) <= 100, {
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
  .superRefine((o, ctx) => {
    if (o.type === "DINE_IN" && !o.tableId) {
      ctx.addIssue({
        code: "custom",
        path: ["tableId"],
        message: "Select a table for dine-in orders",
      });
    }
    if (o.type !== "DINE_IN" && o.tableId) {
      ctx.addIssue({
        code: "custom",
        path: ["tableId"],
        message: "Only dine-in orders can have a table",
      });
    }
    if (o.type === "DELIVERY") {
      if (!o.deliveryAddress)
        ctx.addIssue({
          code: "custom",
          path: ["deliveryAddress"],
          message: "Delivery address is required",
        });
      if (!o.customerPhone && !o.customerId) {
        ctx.addIssue({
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
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;

export const addItemsSchema = z.object({ items: z.array(orderItemSchema).min(1).max(100) });
export type AddItemsInput = z.infer<typeof addItemsSchema>;

/** Updating an item re-prices it, so the full customization is sent again. */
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
    .union([orderStatus, z.string().transform((s) => s.split(","))])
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

// ─── Data access ─────────────────────────────────────────────────────────────

export const orderDetailInclude = {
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
  table: { select: { id: true, name: true } },
  customer: { select: { id: true, name: true, phone: true } },
  createdBy: { select: { id: true, name: true } },
  _count: { select: { items: true } },
} satisfies Prisma.OrderInclude;

type OrderListRow = Prisma.OrderGetPayload<{ include: typeof orderListInclude }>;

/**
 * Locks the order row for the rest of the transaction. Every mutation of an order's
 * items, totals, or payments goes through this, which serializes concurrent edits.
 */
export async function lockOrder(tx: Tx, id: string) {
  const rows = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "Order" WHERE id = ${id}::uuid FOR UPDATE`;
  if (!rows.length) throw ApiError.notFound("Order");
  return tx.order.findUniqueOrThrow({ where: { id }, include: { items: true } });
}

/** Atomically allocates the next order sequence number for a business day. */
export async function nextOrderSequence(tx: Tx, day: string) {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "OrderCounter" (day, value) VALUES (${day}, 1)
    ON CONFLICT (day) DO UPDATE SET value = "OrderCounter".value + 1
    RETURNING value`;
  return rows[0]!.value;
}

type LockedOrder = Order & { items: OrderItem[] };

/** Locks two orders in a stable order (by id) to avoid deadlocks between concurrent merges. */
export async function lockOrderPair(
  tx: Tx,
  a: string,
  b: string,
): Promise<[LockedOrder, LockedOrder]> {
  const [first, second] = [a, b].sort();
  const locked = new Map<string, LockedOrder>();
  locked.set(first!, await lockOrder(tx, first!));
  locked.set(second!, await lockOrder(tx, second!));
  return [locked.get(a)!, locked.get(b)!];
}

/** Recomputes and persists totals from the stored lines and the order's own rate snapshot. */
export async function recalculateOrder(tx: Tx, orderId: string) {
  const [order, settings] = await Promise.all([
    tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } }),
    getSettings(tx),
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
  return tx.order.update({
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
export async function loadOrderDetail(tx: Tx, id: string) {
  const order = await tx.order.findUnique({ where: { id }, include: orderDetailInclude });
  if (!order) throw ApiError.notFound("Order");
  return toOrderDetailDto(order);
}

// ─── DTOs ────────────────────────────────────────────────────────────────────

function balanceDue(o: {
  total: unknown;
  amountPaid: unknown;
  amountRefunded: unknown;
  status: string;
}) {
  if (o.status === "CANCELLED" || o.status === "MERGED") return "0.00";
  const due = money(o.total as string)
    .minus(money(o.amountPaid as string))
    .plus(money(o.amountRefunded as string));
  return toMoneyString(due.isNegative() ? 0 : due);
}

export function toOrderListDto(o: OrderListRow) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    type: o.type,
    status: o.status,
    paymentStatus: o.paymentStatus,
    table: o.table,
    customer: o.customer,
    customerName: o.customerName ?? o.customer?.name ?? null,
    itemCount: o._count.items,
    subtotal: toMoneyString(o.subtotal),
    discountAmount: toMoneyString(o.discountAmount),
    total: toMoneyString(o.total),
    amountPaid: toMoneyString(o.amountPaid),
    amountRefunded: toMoneyString(o.amountRefunded),
    balanceDue: balanceDue(o),
    createdBy: o.createdBy,
    createdAt: o.createdAt,
    completedAt: o.completedAt,
  };
}

export function toOrderDetailDto(o: OrderDetailRow) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    type: o.type,
    status: o.status,
    paymentStatus: o.paymentStatus,
    table: o.table,
    customer: o.customer,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    deliveryAddress: o.deliveryAddress,
    guestCount: o.guestCount,
    notes: o.notes,
    items: o.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      variantId: i.variantId,
      productName: i.productName,
      categoryName: i.categoryName,
      variantName: i.variantName,
      basePrice: toMoneyString(i.basePrice),
      addonsPrice: toMoneyString(i.addonsPrice),
      unitPrice: toMoneyString(i.unitPrice),
      quantity: i.quantity,
      lineTotal: toMoneyString(i.lineTotal),
      isTaxable: i.isTaxable,
      notes: i.notes,
      addons: i.addons.map((a) => ({
        id: a.id,
        addonId: a.addonId,
        addonGroupId: a.addonGroupId,
        addonName: a.addonName,
        groupName: a.groupName,
        price: toMoneyString(a.price),
      })),
    })),
    subtotal: toMoneyString(o.subtotal),
    discountType: o.discountType,
    discountValue: toNullableMoneyString(o.discountValue),
    discountAmount: toMoneyString(o.discountAmount),
    discountReason: o.discountReason,
    serviceChargeRate: toMoneyString(o.serviceChargeRate),
    serviceChargeAmount: toMoneyString(o.serviceChargeAmount),
    taxRate: toMoneyString(o.taxRate),
    taxAmount: toMoneyString(o.taxAmount),
    deliveryFee: toMoneyString(o.deliveryFee),
    total: toMoneyString(o.total),
    amountPaid: toMoneyString(o.amountPaid),
    amountRefunded: toMoneyString(o.amountRefunded),
    balanceDue: balanceDue(o),
    payments: o.payments.map((p) => ({
      id: p.id,
      method: p.method,
      amount: toMoneyString(p.amount),
      tenderedAmount: toNullableMoneyString(p.tenderedAmount),
      changeAmount: toMoneyString(p.changeAmount),
      reference: p.reference,
      amountRefunded: toMoneyString(p.amountRefunded),
      receivedBy: p.receivedBy,
      createdAt: p.createdAt,
      refunds: p.refunds.map((r) => ({
        id: r.id,
        amount: toMoneyString(r.amount),
        method: r.method,
        reason: r.reason,
        issuedBy: r.issuedBy,
        createdAt: r.createdAt,
      })),
    })),
    statusHistory: o.statusHistory.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      changedBy: h.changedBy,
      createdAt: h.createdAt,
    })),
    createdBy: o.createdBy,
    cancelledBy: o.cancelledBy,
    cancelReason: o.cancelReason,
    mergedIntoId: o.mergedIntoId,
    receiptPrintCount: o.receiptPrintCount,
    heldAt: o.heldAt,
    completedAt: o.completedAt,
    cancelledAt: o.cancelledAt,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}
