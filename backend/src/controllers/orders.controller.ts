import { Prisma, type Order, type Role } from "@prisma/client";
import type { Request, Response } from "express";
import { hasPermission } from "../config.js";
import { prisma, type Tx } from "../db.js";
import { audit } from "../lib/audit.js";
import { assertFloorAssignment } from "../lib/floors.js";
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
import {
  ACTIVE_STATUSES,
  calculateOrderTotals,
  discountPercentOf,
  netPaid,
  priceItems,
  pricedItemCreateData,
  recordStatusChange,
} from "../lib/order-math.js";
import { zonedDay, zonedDayRange } from "../lib/time.js";
import { paginate } from "../lib/validation.js";
import {
  loadOrderDetail,
  lockOrder,
  lockOrderPair,
  nextOrderSequence,
  orderListInclude,
  rateSnapshot,
  recalculateOrder,
  toOrderListDto,
  type AddItemsInput,
  type CancelOrderInput,
  type CreateOrderInput,
  type DiscountInput,
  type MergeOrderInput,
  type MoveItemsInput,
  type OrderListQuery,
  type QuoteOrderInput,
  type SetDiscountInput,
  type TransferTableInput,
  type UpdateItemInput,
  type UpdateOrderInput,
} from "../models/orders.model.js";
import { getSettings, toSettingsDto } from "../models/settings.model.js";

/*
 * Every change to an order runs in one transaction that first locks the order row
 * (lockOrder), re-checks the business rules, writes, recalculates totals on the server,
 * and returns the fresh order.
 */

type ItemParams = { id: string; itemId: string };

// ─── Business rules ──────────────────────────────────────────────────────────

function assertActive(order: Order) {
  if (!ACTIVE_STATUSES.includes(order.status)) {
    throw ApiError.conflict(
      `This order is ${order.status.toLowerCase()} and can no longer be changed`,
    );
  }
}

/** Items, discounts and fees are locked once money has been taken, so receipts stay consistent. */
function assertEditable(order: Order) {
  assertActive(order);
  if (money(order.amountPaid).gt(0)) {
    throw ApiError.conflict(
      "This order has payments recorded. Refund them before changing items or charges.",
    );
  }
}

async function assertTableAvailable(tx: Tx, tableId: string, excludeOrderId?: string) {
  // Serialize assignment changes with availability checks; the parent SHARE lock
  // below remains held until the order is committed (or rolled back).
  await tx.$queryRaw`SELECT "id" FROM "RestaurantTable" WHERE "id" = ${tableId}::uuid FOR UPDATE`;
  const table = await tx.restaurantTable.findUnique({ where: { id: tableId } });
  if (!table || !table.isActive) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "tableId", message: "Table not found or inactive" },
    ]);
  }
  await assertFloorAssignment(tx, table.section, false, "tableId");
  const occupant = await tx.order.findFirst({
    where: {
      tableId,
      status: { in: ACTIVE_STATUSES },
      ...(excludeOrderId ? { id: { not: excludeOrderId } } : {}),
    },
    select: { orderNumber: true },
  });
  if (occupant) {
    throw ApiError.conflict(`Table ${table.name} is occupied by order ${occupant.orderNumber}`);
  }
  return table;
}

/**
 * The database allows one active order per table. If two requests race for the same table,
 * turn the unique-index error into a friendly conflict.
 */
async function withTableGuard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const tableTaken =
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002" &&
      JSON.stringify(err.meta ?? {}).includes("tableId");
    if (tableTaken) {
      throw ApiError.conflict("That table was just taken by another order. Choose another table.");
    }
    throw err;
  }
}

/** Cashiers may discount up to the configured percentage; larger discounts need orders:discount. */
async function assertDiscountAllowed(
  tx: Tx,
  role: Role,
  discount: DiscountInput,
  subtotal: Prisma.Decimal | string,
) {
  if (hasPermission(role, "orders:discount")) return;
  const settings = await getSettings(tx);
  const limit = money(settings.cashierMaxDiscountPercent);
  const amount =
    discount.type === "PERCENTAGE"
      ? money(subtotal).times(discount.value).div(100)
      : money(discount.value);
  if (limit.lte(0) || discountPercentOf(subtotal, amount).gt(limit)) {
    throw ApiError.forbidden(
      limit.gt(0)
        ? `Discounts above ${limit.toFixed(2)}% require a manager`
        : "Applying discounts requires a manager",
    );
  }
}

async function assertCustomer(tx: Tx, customerId: string | null | undefined) {
  if (!customerId) return null;
  const customer = await tx.customer.findUnique({ where: { id: customerId } });
  if (!customer) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "customerId", message: "Customer not found" },
    ]);
  }
  return customer;
}

// ─── Reading ─────────────────────────────────────────────────────────────────

export async function list(req: Request, res: Response) {
  const query = validQuery<OrderListQuery>(req);
  const settings = await getSettings();
  const statuses = query.status
    ? Array.isArray(query.status)
      ? query.status
      : [query.status]
    : undefined;
  const where: Prisma.OrderWhereInput = {
    ...(statuses ? { status: { in: statuses } } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.paymentStatus ? { paymentStatus: query.paymentStatus } : {}),
    ...(query.tableId ? { tableId: query.tableId } : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
    ...(query.createdById ? { createdById: query.createdById } : {}),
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
            { orderNumber: { contains: query.search, mode: "insensitive" } },
            { customerName: { contains: query.search, mode: "insensitive" } },
            { customerPhone: { contains: query.search } },
            { customer: { name: { contains: query.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      include: orderListInclude,
      orderBy: { [query.sortBy]: query.sortOrder },
      ...paginate(query),
    }),
    prisma.order.count({ where }),
  ]);
  sendPage(res, rows.map(toOrderListDto), total, query, "Orders retrieved successfully");
}

/** Open and held orders for the POS "active orders" panel. */
export async function active(_req: Request, res: Response) {
  const rows = await prisma.order.findMany({
    where: { status: { in: ACTIVE_STATUSES } },
    include: orderListInclude,
    orderBy: { createdAt: "asc" },
    take: 200,
  });
  sendSuccess(res, rows.map(toOrderListDto), "Active orders retrieved");
}

export async function get(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  sendSuccess(res, await prisma.$transaction((tx) => loadOrderDetail(tx, id)), "Order retrieved");
}

/** Server-side pricing for an unsaved cart, using the same rules as a real order. */
export async function quote(req: Request, res: Response) {
  const input = validBody<QuoteOrderInput>(req);
  const result = await prisma.$transaction(async (tx) => {
    const settings = await getSettings(tx);
    const priced = await priceItems(tx, input.items, input.type);
    const rates = rateSnapshot(settings, input.type);
    const totals = calculateOrderTotals({
      lines: priced,
      discount: input.discount ? { type: input.discount.type, value: input.discount.value } : null,
      serviceChargeRate: rates.serviceChargeRate,
      taxRate: rates.taxRate,
      taxOnServiceCharge: settings.taxOnServiceCharge,
      deliveryFee:
        input.type === "DELIVERY" ? (input.deliveryFee ?? settings.defaultDeliveryFee) : 0,
    });
    return {
      items: priced.map((i) => ({
        unitPrice: i.unitPrice.toFixed(2),
        lineTotal: i.lineTotal.toFixed(2),
      })),
      subtotal: totals.subtotal.toFixed(2),
      discountAmount: totals.discountAmount.toFixed(2),
      serviceChargeRate: money(rates.serviceChargeRate).toFixed(2),
      serviceChargeAmount: totals.serviceChargeAmount.toFixed(2),
      taxRate: money(rates.taxRate).toFixed(2),
      taxAmount: totals.taxAmount.toFixed(2),
      deliveryFee: totals.deliveryFee.toFixed(2),
      total: totals.total.toFixed(2),
    };
  });
  sendSuccess(res, result, "Quote calculated");
}

export async function receipt(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const [order, settings] = await Promise.all([
    prisma.$transaction((tx) => loadOrderDetail(tx, id)),
    getSettings(),
  ]);
  sendSuccess(res, { order, business: toSettingsDto(settings) }, "Receipt retrieved");
}

/** Records a print; any print after the first is audited as a reprint. */
export async function recordPrint(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const order = await prisma.order.update({
    where: { id },
    data: { receiptPrintCount: { increment: 1 } },
    select: { orderNumber: true, receiptPrintCount: true },
  });
  if (order.receiptPrintCount > 1) {
    await audit(req, "order.receipt_reprinted", "Order", id, {
      orderNumber: order.orderNumber,
      printCount: order.receiptPrintCount,
    });
  }
  sendSuccess(res, { printCount: order.receiptPrintCount }, "Print recorded");
}

// ─── Creating and editing ────────────────────────────────────────────────────

export async function create(req: Request, res: Response) {
  const input = validBody<CreateOrderInput>(req);
  const user = currentUser(req);
  const order = await withTableGuard(() =>
    prisma.$transaction(async (tx) => {
      const settings = await getSettings(tx);
      if (input.tableId) await assertTableAvailable(tx, input.tableId);
      const customer = await assertCustomer(tx, input.customerId);
      const priced = await priceItems(tx, input.items, input.type);

      const subtotal = priced.reduce((s, i) => s.plus(i.lineTotal), money(0));
      if (input.discount) {
        await assertDiscountAllowed(tx, user.role, input.discount, subtotal.toFixed(2));
      }

      // Order number: PREFIX-YYMMDD-NNNN, numbered per business day.
      const day = zonedDay(new Date(), settings.timezone);
      const seq = await nextOrderSequence(tx, day);
      const orderNumber = `${settings.orderNumberPrefix}-${day.slice(2).replaceAll("-", "")}-${String(seq).padStart(4, "0")}`;
      const status = input.hold ? "HELD" : "OPEN";

      const created = await tx.order.create({
        data: {
          orderNumber,
          type: input.type,
          status,
          tableId: input.type === "DINE_IN" ? input.tableId : null,
          customerId: customer?.id ?? null,
          customerName: input.customerName ?? customer?.name ?? null,
          customerPhone: input.customerPhone ?? customer?.phone ?? null,
          deliveryAddress:
            input.type === "DELIVERY" ? (input.deliveryAddress ?? customer?.address ?? null) : null,
          deliveryFee:
            input.type === "DELIVERY" ? (input.deliveryFee ?? settings.defaultDeliveryFee) : 0,
          guestCount: input.guestCount ?? null,
          notes: input.notes ?? null,
          discountType: input.discount?.type ?? null,
          discountValue: input.discount?.value ?? null,
          discountReason: input.discount?.reason ?? null,
          ...rateSnapshot(settings, input.type),
          heldAt: input.hold ? new Date() : null,
          createdById: user.id,
          items: { create: priced.map(pricedItemCreateData) },
        },
      });
      await recalculateOrder(tx, created.id);
      await recordStatusChange(tx, created.id, null, status, user.id);
      if (input.discount) {
        const metadata = { orderNumber, ...input.discount };
        await audit(req, "order.discount_applied", "Order", created.id, metadata, tx);
      }
      return loadOrderDetail(tx, created.id);
    }),
  );
  sendCreated(res, order, "Order created");
}

export async function update(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateOrderInput>(req);
  const order = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, id);
    assertActive(locked);
    const customer =
      input.customerId !== undefined ? await assertCustomer(tx, input.customerId) : undefined;
    if (input.deliveryFee !== undefined) {
      if (locked.type !== "DELIVERY") {
        throw ApiError.badRequest("Delivery fee applies only to delivery orders");
      }
      assertEditable(locked);
    }
    await tx.order.update({
      where: { id },
      data: {
        ...input,
        ...(customer
          ? {
              customerName: input.customerName ?? customer.name,
              customerPhone: input.customerPhone ?? customer.phone,
            }
          : {}),
        ...(locked.type !== "DELIVERY" ? { deliveryAddress: undefined } : {}),
      },
    });
    await recalculateOrder(tx, id);
    return loadOrderDetail(tx, id);
  });
  sendSuccess(res, order, "Order updated");
}

export async function addItems(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<AddItemsInput>(req);
  const order = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, id);
    assertEditable(locked);
    const priced = await priceItems(tx, input.items, locked.type);
    for (const item of priced) {
      await tx.orderItem.create({ data: { orderId: id, ...pricedItemCreateData(item) } });
    }
    await recalculateOrder(tx, id);
    return loadOrderDetail(tx, id);
  });
  sendSuccess(res, order, "Items added");
}

/** Changing quantity or customization re-prices the line at current menu prices. */
export async function updateItem(req: Request, res: Response) {
  const { id, itemId } = validParams<ItemParams>(req);
  const input = validBody<UpdateItemInput>(req);
  const order = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, id);
    assertEditable(locked);
    const item = locked.items.find((i) => i.id === itemId);
    if (!item) throw ApiError.notFound("Order item");
    const [priced] = await priceItems(tx, [{ ...input, productId: item.productId }], locked.type);
    await tx.orderItem.delete({ where: { id: itemId } });
    await tx.orderItem.create({ data: { orderId: id, ...pricedItemCreateData(priced!) } });
    await recalculateOrder(tx, id);
    return loadOrderDetail(tx, id);
  });
  sendSuccess(res, order, "Item updated");
}

export async function removeItem(req: Request, res: Response) {
  const { id, itemId } = validParams<ItemParams>(req);
  const order = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, id);
    assertEditable(locked);
    if (!locked.items.some((i) => i.id === itemId)) throw ApiError.notFound("Order item");
    if (locked.items.length === 1) {
      throw ApiError.conflict("An order needs at least one item. Cancel the order instead.");
    }
    await tx.orderItem.delete({ where: { id: itemId } });
    await recalculateOrder(tx, id);
    return loadOrderDetail(tx, id);
  });
  sendSuccess(res, order, "Item removed");
}

export async function setDiscount(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<SetDiscountInput>(req);
  const user = currentUser(req);
  const order = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, id);
    assertEditable(locked);
    if (input.discount) await assertDiscountAllowed(tx, user.role, input.discount, locked.subtotal);
    await tx.order.update({
      where: { id },
      data: {
        discountType: input.discount?.type ?? null,
        discountValue: input.discount?.value ?? null,
        discountReason: input.discount?.reason ?? null,
      },
    });
    const updated = await recalculateOrder(tx, id);
    const action = input.discount ? "order.discount_applied" : "order.discount_removed";
    const metadata = {
      orderNumber: locked.orderNumber,
      ...(input.discount ?? {}),
      discountAmount: updated.discountAmount.toFixed(2),
    };
    await audit(req, action, "Order", id, metadata, tx);
    return loadOrderDetail(tx, id);
  });
  sendSuccess(res, order, "Discount updated");
}

// ─── Status changes ──────────────────────────────────────────────────────────

export async function hold(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const order = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, id);
    if (locked.status !== "OPEN") throw ApiError.conflict("Only open orders can be held");
    await tx.order.update({ where: { id }, data: { status: "HELD", heldAt: new Date() } });
    await recordStatusChange(tx, id, "OPEN", "HELD", currentUser(req).id);
    return loadOrderDetail(tx, id);
  });
  sendSuccess(res, order, "Order held");
}

export async function resume(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const order = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, id);
    if (locked.status !== "HELD") throw ApiError.conflict("Only held orders can be resumed");
    await tx.order.update({ where: { id }, data: { status: "OPEN", heldAt: null } });
    await recordStatusChange(tx, id, "HELD", "OPEN", currentUser(req).id);
    return loadOrderDetail(tx, id);
  });
  sendSuccess(res, order, "Order resumed");
}

/** Cancelling requires the orders:cancel permission (route) and no un-refunded payments. */
export async function cancel(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<CancelOrderInput>(req);
  const user = currentUser(req);
  const order = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, id);
    assertActive(locked);
    if (netPaid(locked).gt(0)) {
      throw ApiError.conflict("Refund all payments on this order before cancelling it");
    }
    await tx.order.update({
      where: { id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelledById: user.id,
        cancelReason: input.reason,
      },
    });
    await recordStatusChange(tx, id, locked.status, "CANCELLED", user.id, input.reason);
    const metadata = {
      orderNumber: locked.orderNumber,
      total: locked.total.toFixed(2),
      reason: input.reason,
    };
    await audit(req, "order.cancelled", "Order", id, metadata, tx);
    return loadOrderDetail(tx, id);
  });
  sendSuccess(res, order, "Order cancelled");
}

/** Completes an order whose balance is zero (e.g. fully discounted). Paid orders complete automatically. */
export async function complete(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const order = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, id);
    assertActive(locked);
    if (!locked.items.length) throw ApiError.conflict("The order has no items");
    if (netPaid(locked).lt(money(locked.total))) {
      throw ApiError.conflict("The order still has a balance due. Record payment to complete it.");
    }
    await tx.order.update({
      where: { id },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    await recordStatusChange(tx, id, locked.status, "COMPLETED", currentUser(req).id);
    return loadOrderDetail(tx, id);
  });
  sendSuccess(res, order, "Order completed");
}

// ─── Tables, merges and bill splits ──────────────────────────────────────────

export async function transferTable(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const { tableId } = validBody<TransferTableInput>(req);
  const order = await withTableGuard(() =>
    prisma.$transaction(async (tx) => {
      const locked = await lockOrder(tx, id);
      assertActive(locked);
      if (locked.type !== "DINE_IN") {
        throw ApiError.conflict("Only dine-in orders can be moved between tables");
      }
      if (locked.tableId === tableId) {
        throw ApiError.badRequest("The order is already at this table");
      }
      const table = await assertTableAvailable(tx, tableId, id);
      await tx.order.update({ where: { id }, data: { tableId } });
      const metadata = {
        orderNumber: locked.orderNumber,
        fromTableId: locked.tableId,
        toTableId: tableId,
        toTable: table.name,
      };
      await audit(req, "order.table_transferred", "Order", id, metadata, tx);
      return loadOrderDetail(tx, id);
    }),
  );
  sendSuccess(res, order, "Order moved");
}

/** Moves every item of the source order into this order; the source becomes MERGED and frees its table. */
export async function merge(req: Request, res: Response) {
  const { id: targetId } = validParams<IdParams>(req);
  const { sourceOrderId: sourceId } = validBody<MergeOrderInput>(req);
  if (targetId === sourceId) throw ApiError.badRequest("Cannot merge an order into itself");
  const order = await prisma.$transaction(async (tx) => {
    const [target, source] = await lockOrderPair(tx, targetId, sourceId);
    assertEditable(target);
    assertEditable(source);
    await tx.orderItem.updateMany({ where: { orderId: sourceId }, data: { orderId: targetId } });
    await tx.order.update({
      where: { id: sourceId },
      data: { status: "MERGED", mergedIntoId: targetId, tableId: null },
    });
    const note = `Merged into ${target.orderNumber}`;
    await recordStatusChange(tx, sourceId, source.status, "MERGED", currentUser(req).id, note);
    await recalculateOrder(tx, sourceId);
    await recalculateOrder(tx, targetId);
    const metadata = { target: target.orderNumber, source: source.orderNumber };
    await audit(req, "order.merged", "Order", targetId, metadata, tx);
    return loadOrderDetail(tx, targetId);
  });
  sendSuccess(res, order, "Orders merged");
}

/** Moves whole items or part of their quantity to another active order (bill splitting). */
export async function moveItems(req: Request, res: Response) {
  const { id: sourceId } = validParams<IdParams>(req);
  const { targetOrderId: targetId, items: moves } = validBody<MoveItemsInput>(req);
  if (targetId === sourceId) throw ApiError.badRequest("Choose a different order");
  const order = await prisma.$transaction(async (tx) => {
    const [source, target] = await lockOrderPair(tx, sourceId, targetId);
    assertEditable(source);
    assertEditable(target);

    const remaining = new Map(source.items.map((i) => [i.id, i.quantity]));
    for (const move of moves) {
      const qty = remaining.get(move.itemId);
      if (qty === undefined) throw ApiError.notFound("Order item");
      if (move.quantity > qty) {
        throw ApiError.badRequest("Cannot move more than the ordered quantity");
      }
      remaining.set(move.itemId, qty - move.quantity);
    }
    if ([...remaining.values()].every((q) => q === 0)) {
      throw ApiError.conflict("Moving every item would empty the order. Merge the orders instead.");
    }

    for (const move of moves) {
      const item = await tx.orderItem.findUniqueOrThrow({
        where: { id: move.itemId },
        include: { addons: true },
      });
      if (move.quantity === item.quantity) {
        await tx.orderItem.update({ where: { id: item.id }, data: { orderId: targetId } });
        continue;
      }
      // Partial move: shrink the original line and copy its price snapshot to the target order.
      const keep = item.quantity - move.quantity;
      await tx.orderItem.update({
        where: { id: item.id },
        data: { quantity: keep, lineTotal: money(item.unitPrice).times(keep).toFixed(2) },
      });
      const { id: _id, orderId: _o, createdAt: _c, updatedAt: _u, addons, ...snapshot } = item;
      await tx.orderItem.create({
        data: {
          ...snapshot,
          orderId: targetId,
          quantity: move.quantity,
          lineTotal: money(item.unitPrice).times(move.quantity).toFixed(2),
          addons: { create: addons.map(({ id: _a, orderItemId: _oi, ...a }) => a) },
        },
      });
    }
    await recalculateOrder(tx, sourceId);
    await recalculateOrder(tx, targetId);
    const metadata = { from: source.orderNumber, to: target.orderNumber, moves };
    await audit(req, "order.items_moved", "Order", sourceId, metadata, tx);
    return loadOrderDetail(tx, sourceId);
  });
  sendSuccess(res, order, "Items moved");
}
