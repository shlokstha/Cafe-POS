import { Prisma, type Order, type Role } from "@prisma/client";
import type { Request, Response } from "express";
import { hasPermission } from "../config.js";
import { prisma, type TransactionClient } from "../db.js";
import { audit } from "../lib/audit.js";
import { assertFloorAssignment } from "../lib/floors.js";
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
  discountOrderSelect,
  loadOrderDetail,
  lockOrder,
  lockOrderPair,
  nextOrderSequence,
  orderListInclude,
  rateSnapshot,
  recalculateOrder,
  toDiscountOrderDto,
  toOrderListDto,
  type AddItemsInput,
  type CancelOrderInput,
  type CreateOrderInput,
  type DiscountInput,
  type DiscountListQuery,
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
import type { PrintKitchenOrderInput, PrintOrderInput } from "../models/printers.model.js";
import { createNetworkPrinter } from "../services/printing/printer.js";
import { renderOrderReceipt } from "../services/printing/layouts/order-receipt.js";
import { renderKitchenOrder } from "../services/printing/layouts/kitchen-order.js";

/*
 * Every change to an order runs in one transaction that first locks the order row
 * (lockOrder), re-checks the business rules, writes, recalculates totals on the server,
 * and returns the fresh order.
 */

type ItemParams = { id: string; itemId: string };

// ─── Business rules ──────────────────────────────────────────────────────────

function assertOrderActive(order: Order) {
  if (!ACTIVE_STATUSES.includes(order.status)) {
    throw ApiError.conflict(
      `This order is ${order.status.toLowerCase()} and can no longer be changed`,
    );
  }
}

/** Items, discounts and fees are locked once money has been taken, so receipts stay consistent. */
function assertOrderEditable(order: Order) {
  assertOrderActive(order);
  if (money(order.amountPaid).gt(0)) {
    throw ApiError.conflict(
      "This order has payments recorded. Refund them before changing items or charges.",
    );
  }
}

async function assertTableAvailable(
  transaction: TransactionClient,
  tableId: string,
  excludeOrderId?: string,
) {
  // Serialize assignment changes with availability checks; the parent SHARE lock
  // below remains held until the order is committed (or rolled back).
  await transaction.$queryRaw`SELECT "id" FROM "RestaurantTable" WHERE "id" = ${tableId}::uuid FOR UPDATE`;
  const table = await transaction.restaurantTable.findUnique({ where: { id: tableId } });
  if (!table || !table.isActive) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "tableId", message: "Table not found or inactive" },
    ]);
  }
  await assertFloorAssignment(transaction, table.section, false, "tableId");
  const occupyingOrder = await transaction.order.findFirst({
    where: {
      tableId,
      status: { in: ACTIVE_STATUSES },
      ...(excludeOrderId ? { id: { not: excludeOrderId } } : {}),
    },
    select: { orderNumber: true },
  });
  if (occupyingOrder) {
    throw ApiError.conflict(
      `Table ${table.name} is occupied by order ${occupyingOrder.orderNumber}`,
    );
  }
  return table;
}

/**
 * The database allows one active order per table. If two requests race for the same table,
 * turn the unique-index error into a friendly conflict.
 */
async function withTableAssignmentGuard<T>(performTableAssignment: () => Promise<T>): Promise<T> {
  try {
    return await performTableAssignment();
  } catch (assignmentError) {
    const tableTaken =
      assignmentError instanceof Prisma.PrismaClientKnownRequestError &&
      assignmentError.code === "P2002" &&
      JSON.stringify(assignmentError.meta ?? {}).includes("tableId");
    if (tableTaken) {
      throw ApiError.conflict("That table was just taken by another order. Choose another table.");
    }
    throw assignmentError;
  }
}

/** Cashiers may discount up to the configured percentage; larger discounts need orders:discount. */
async function assertDiscountAllowed(
  transaction: TransactionClient,
  role: Role,
  discount: DiscountInput,
  subtotal: Prisma.Decimal | string,
) {
  if (hasPermission(role, "orders:discount")) return;
  const settings = await getSettings(transaction);
  const maximumDiscountPercent = money(settings.cashierMaxDiscountPercent);
  const discountAmount =
    discount.type === "PERCENTAGE"
      ? money(subtotal).times(discount.value).div(100)
      : money(discount.value);
  if (
    maximumDiscountPercent.lte(0) ||
    discountPercentOf(subtotal, discountAmount).gt(maximumDiscountPercent)
  ) {
    throw ApiError.forbidden(
      maximumDiscountPercent.gt(0)
        ? `Discounts above ${maximumDiscountPercent.toFixed(2)}% require a manager`
        : "Applying discounts requires a manager",
    );
  }
}

async function assertCustomerExists(
  transaction: TransactionClient,
  customerId: string | null | undefined,
) {
  if (!customerId) return null;
  const customer = await transaction.customer.findUnique({ where: { id: customerId } });
  if (!customer) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "customerId", message: "Customer not found" },
    ]);
  }
  return customer;
}

// ─── Reading ─────────────────────────────────────────────────────────────────

/** Lists orders with a positive discount; the date range is on Order.createdAt. */
export async function listDiscountOrders(request: Request, response: Response) {
  const query = validQuery<DiscountListQuery>(request);
  const settings = await getSettings();
  const where: Prisma.OrderWhereInput = {
    discountAmount: { gt: 0 },
    ...(query.status ? { status: query.status } : {}),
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
  const [orders, total, totals] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      select: discountOrderSelect,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { id: "desc" }],
      ...paginate(query),
    }),
    prisma.order.count({ where }),
    prisma.order.aggregate({ where, _sum: { discountAmount: true } }),
  ]);
  sendPaginatedResponse(
    response,
    orders.map(toDiscountOrderDto),
    total,
    query,
    "Discounts retrieved successfully",
    {
      totalAmount: money(totals._sum.discountAmount).toFixed(2),
    },
  );
}

export async function listOrders(request: Request, response: Response) {
  const orderQuery = validQuery<OrderListQuery>(request);
  const settings = await getSettings();
  const statuses = orderQuery.status
    ? Array.isArray(orderQuery.status)
      ? orderQuery.status
      : [orderQuery.status]
    : undefined;
  const where: Prisma.OrderWhereInput = {
    ...(statuses ? { status: { in: statuses } } : {}),
    ...(orderQuery.type ? { type: orderQuery.type } : {}),
    ...(orderQuery.paymentStatus ? { paymentStatus: orderQuery.paymentStatus } : {}),
    ...(orderQuery.tableId ? { tableId: orderQuery.tableId } : {}),
    ...(orderQuery.customerId ? { customerId: orderQuery.customerId } : {}),
    ...(orderQuery.createdById ? { createdById: orderQuery.createdById } : {}),
    ...(orderQuery.from || orderQuery.to
      ? {
          createdAt: zonedDayRange(
            orderQuery.from ?? "2000-01-01",
            orderQuery.to ?? zonedDay(new Date(), settings.timezone),
            settings.timezone,
          ),
        }
      : {}),
    ...(orderQuery.search
      ? {
          OR: [
            { orderNumber: { contains: orderQuery.search, mode: "insensitive" } },
            { customerName: { contains: orderQuery.search, mode: "insensitive" } },
            { customerPhone: { contains: orderQuery.search } },
            { customer: { name: { contains: orderQuery.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [matchingOrders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      include: orderListInclude,
      orderBy: { [orderQuery.sortBy]: orderQuery.sortOrder },
      ...paginate(orderQuery),
    }),
    prisma.order.count({ where }),
  ]);
  sendPaginatedResponse(
    response,
    matchingOrders.map(toOrderListDto),
    total,
    orderQuery,
    "Orders retrieved successfully",
  );
}

/** Open and held orders for the POS "active orders" panel. */
export async function listActiveOrders(_request: Request, response: Response) {
  const activeOrders = await prisma.order.findMany({
    where: { status: { in: ACTIVE_STATUSES } },
    include: orderListInclude,
    orderBy: { createdAt: "asc" },
    take: 200,
  });
  sendSuccessResponse(response, activeOrders.map(toOrderListDto), "Active orders retrieved");
}

export async function getOrder(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  sendSuccessResponse(
    response,
    await loadOrderDetail(prisma, id),
    "Order retrieved",
  );
}

/** Server-side pricing for an unsaved cart, using the same rules as a real order. */
export async function quoteOrder(request: Request, response: Response) {
  const input = validBody<QuoteOrderInput>(request);
  const result = await prisma.$transaction(async (transaction) => {
    const settings = await getSettings(transaction);
    const pricedItems = await priceItems(transaction, input.items, input.type);
    const rates = rateSnapshot(settings, input.type);
    const totals = calculateOrderTotals({
      lines: pricedItems,
      discount: input.discount ? { type: input.discount.type, value: input.discount.value } : null,
      serviceChargeRate: rates.serviceChargeRate,
      taxRate: rates.taxRate,
      taxOnServiceCharge: settings.taxOnServiceCharge,
      deliveryFee:
        input.type === "DELIVERY" ? (input.deliveryFee ?? settings.defaultDeliveryFee) : 0,
    });
    return {
      items: pricedItems.map((pricedItem) => ({
        unitPrice: pricedItem.unitPrice.toFixed(2),
        lineTotal: pricedItem.lineTotal.toFixed(2),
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
  sendSuccessResponse(response, result, "Quote calculated");
}

export async function getOrderReceipt(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const [order, settings] = await Promise.all([
    loadOrderDetail(prisma, id),
    getSettings(),
  ]);
  sendSuccessResponse(response, { order, business: toSettingsDto(settings) }, "Receipt retrieved");
}

export async function printOrderReceipt(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const { printerId } = validBody<PrintOrderInput>(request);

  const [order, settings, printer] = await Promise.all([
    loadOrderDetail(prisma, id),
    getSettings(),
    prisma.printer.findFirst({
      where: {
        isActive: true,
        archivedAt: null,
        ...(printerId ? { id: printerId } : { isDefault: true }),
      },
    }),
  ]);

  if (!printer)
    throw ApiError.badRequest(
      "Configure an active receipt printer and set it as default, or select a printer",
    );

  const thermalPrinter = createNetworkPrinter(printer);
  renderOrderReceipt(thermalPrinter, {
    order,
    business: toSettingsDto(settings),
  });

  try {
    await thermalPrinter.execute();
  } catch {
    throw new ApiError(
      502,
      "Could not confirm receipt delivery. Check the printer before trying again to avoid a duplicate",
    );
  }
  await recordOrderReceiptPrint(request, response);
}

/** Reserve additions durably before touching hardware. Uncertain portions are never retried. */
export async function printKitchenOrder(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const { printerId } = validBody<PrintKitchenOrderInput>(request);
  const reservation = await prisma.$transaction(async (transaction) => {
    const lockedOrder = await lockOrder(transaction, id);
    if (lockedOrder.status === "CANCELLED" || lockedOrder.status === "MERGED")
      throw ApiError.conflict("Cancelled or merged orders cannot be sent to the kitchen");
    if (!lockedOrder.items.length)
      throw ApiError.conflict("Add items before sending an order to the kitchen");
    const printer = await transaction.printer.findFirst({
      where: { ...(printerId ? { id: printerId } : {}), isActive: true, archivedAt: null },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    if (!printer) {
      if (printerId) throw ApiError.badRequest("Select an active saved kitchen printer");
      return { reason: "NO_PRINTER" as const };
    }
    const order = await loadOrderDetail(transaction, id);
    const additions = order.items
      .map((item) => ({ ...item, quantity: item.quantity - item.kitchenQuantity }))
      .filter((item) => item.quantity > 0);
    if (!additions.length) return { reason: "NO_NEW_ITEMS" as const };
    const settings = await getSettings(transaction);
    const thermalPrinter = createNetworkPrinter(printer);
    renderKitchenOrder(thermalPrinter, {
      business: { businessName: settings.businessName, timezone: settings.timezone },
      order: {
        orderNumber: order.orderNumber,
        type: order.type,
        table: order.table,
        guestCount: order.guestCount,
        createdBy: order.createdBy,
        notes: order.notes,
        items: additions.map((item) => ({
          quantity: item.quantity,
          productName: item.productName,
          variantName: item.variantName,
          notes: item.notes,
          addons: item.addons.map(({ groupName, addonName }) => ({ groupName, addonName })),
        })),
      },
    });
    const kitchenOrder = await transaction.kitchenOrder.create({
      data: {
        orderId: id,
        printerId: printer.id,
        printerName: printer.name,
        itemCount: additions.reduce((count, item) => count + item.quantity, 0),
        renderedBytes: Uint8Array.from(thermalPrinter.getBuffer()),
      },
    });
    for (const item of additions) {
      await transaction.orderItem.update({
        where: { id: item.id },
        data: { kitchenQuantity: { increment: item.quantity } },
      });
    }
    await audit(request, "order.kitchen_order_reserved", "Order", id,
      { kitchenOrderId: kitchenOrder.id, printerId: printer.id, itemCount: kitchenOrder.itemCount }, transaction);
    return { kitchenOrder, thermalPrinter };
  });

  if ("reason" in reservation) {
    sendSuccessResponse(response,
      { sent: false, reason: reservation.reason, order: await loadOrderDetail(prisma, id) },
      reservation.reason === "NO_PRINTER" ? "No kitchen printer configured" : "No new kitchen items");
    return;
  }
  const { kitchenOrder, thermalPrinter } = reservation;
  let status: "SENT" | "UNCONFIRMED" = "SENT";
  try {
    await thermalPrinter.execute();
  } catch {
    status = "UNCONFIRMED";
  }
  await prisma.$transaction(async (transaction) => {
    await transaction.kitchenOrder.update({ where: { id: kitchenOrder.id }, data: { status } });
    await audit(request, status === "SENT" ? "order.kitchen_order_sent" : "order.kitchen_order_unconfirmed",
      "Order", id, { kitchenOrderId: kitchenOrder.id, printerId: kitchenOrder.printerId, itemCount: kitchenOrder.itemCount }, transaction);
  });
  sendSuccessResponse(
    response,
    {
      sent: status === "SENT",
      ...(status === "UNCONFIRMED" ? { reason: "UNCONFIRMED" as const } : {}),
      kitchenOrderId: kitchenOrder.id,
      order: await loadOrderDetail(prisma, id),
    },
    status === "SENT" ? "Sent to printer. Check the device for physical output"
      : "Delivery unconfirmed. Coordinate with the kitchen manually; these quantities will not be sent again",
  );
}

/** Records a print; any print after the first is audited as a reprint. */
export async function recordOrderReceiptPrint(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const order = await prisma.order.update({
    where: { id },
    data: { receiptPrintCount: { increment: 1 } },
    select: { orderNumber: true, receiptPrintCount: true },
  });
  if (order.receiptPrintCount > 1) {
    await audit(request, "order.receipt_reprinted", "Order", id, {
      orderNumber: order.orderNumber,
      printCount: order.receiptPrintCount,
    });
  }
  sendSuccessResponse(response, { printCount: order.receiptPrintCount }, "Print recorded");
}

// ─── Creating and editing ────────────────────────────────────────────────────

export async function createOrder(request: Request, response: Response) {
  const input = validBody<CreateOrderInput>(request);
  const user = currentUser(request);
  const order = await withTableAssignmentGuard(() =>
    prisma.$transaction(async (transaction) => {
      const settings = await getSettings(transaction);
      if (input.tableId) await assertTableAvailable(transaction, input.tableId);
      const customer = await assertCustomerExists(transaction, input.customerId);
      const pricedItems = await priceItems(transaction, input.items, input.type);

      const subtotal = pricedItems.reduce(
        (subtotalAmount, pricedItem) => subtotalAmount.plus(pricedItem.lineTotal),
        money(0),
      );
      if (input.discount) {
        await assertDiscountAllowed(transaction, user.role, input.discount, subtotal.toFixed(2));
      }

      // Order number: PREFIX-YYMMDD-NNNN, numbered per business day.
      const day = zonedDay(new Date(), settings.timezone);
      const orderSequence = await nextOrderSequence(transaction, day);
      const orderNumber = `${settings.orderNumberPrefix}-${day.slice(2).replaceAll("-", "")}-${String(orderSequence).padStart(4, "0")}`;
      const status = input.hold ? "HELD" : "OPEN";

      const created = await transaction.order.create({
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
          items: { create: pricedItems.map(pricedItemCreateData) },
        },
      });
      await recalculateOrder(transaction, created.id);
      await recordStatusChange(transaction, created.id, null, status, user.id);
      if (input.discount) {
        const metadata = { orderNumber, ...input.discount };
        await audit(request, "order.discount_applied", "Order", created.id, metadata, transaction);
      }
      return loadOrderDetail(transaction, created.id);
    }),
  );
  sendCreatedResponse(response, order, "Order created");
}

export async function updateOrder(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateOrderInput>(request);
  const order = await prisma.$transaction(async (transaction) => {
    const lockedOrder = await lockOrder(transaction, id);
    assertOrderActive(lockedOrder);
    const customer =
      input.customerId !== undefined
        ? await assertCustomerExists(transaction, input.customerId)
        : undefined;
    if (input.deliveryFee !== undefined) {
      if (lockedOrder.type !== "DELIVERY") {
        throw ApiError.badRequest("Delivery fee applies only to delivery orders");
      }
      assertOrderEditable(lockedOrder);
    }
    await transaction.order.update({
      where: { id },
      data: {
        ...input,
        ...(customer
          ? {
              customerName: input.customerName ?? customer.name,
              customerPhone: input.customerPhone ?? customer.phone,
            }
          : {}),
        ...(lockedOrder.type !== "DELIVERY" ? { deliveryAddress: undefined } : {}),
      },
    });
    await recalculateOrder(transaction, id);
    return loadOrderDetail(transaction, id);
  });
  sendSuccessResponse(response, order, "Order updated");
}

export async function addOrderItems(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<AddItemsInput>(request);
  const order = await prisma.$transaction(async (transaction) => {
    const lockedOrder = await lockOrder(transaction, id);
    assertOrderEditable(lockedOrder);
    const pricedItems = await priceItems(transaction, input.items, lockedOrder.type);
    for (const item of pricedItems) {
      await transaction.orderItem.create({ data: { orderId: id, ...pricedItemCreateData(item) } });
    }
    await recalculateOrder(transaction, id);
    return loadOrderDetail(transaction, id);
  });
  sendSuccessResponse(response, order, "Items added");
}

/** Preserve line identity. Reserved portions keep their preparation and price snapshots. */
export async function updateOrderItem(request: Request, response: Response) {
  const { id, itemId } = validParams<ItemParams>(request);
  const input = validBody<UpdateItemInput>(request);
  const order = await prisma.$transaction(async (transaction) => {
    const lockedOrder = await lockOrder(transaction, id);
    assertOrderEditable(lockedOrder);
    const item = lockedOrder.items.find((orderItem) => orderItem.id === itemId);
    if (!item) throw ApiError.notFound("Order item");
    if (item.kitchenQuantity > 0) {
      const savedAddons = await transaction.orderItemAddon.findMany({ where: { orderItemId: itemId } });
      const canonicalAddons = (addons: { addonGroupId: string; addonId: string }[]) =>
        addons.map((addon) => `${addon.addonGroupId}:${addon.addonId}`).sort().join(",");
      if (input.quantity < item.kitchenQuantity ||
          (input.variantId ?? null) !== item.variantId || (input.notes ?? null) !== item.notes ||
          canonicalAddons(input.addons) !== canonicalAddons(savedAddons)) {
        throw ApiError.conflict("Kitchen-reserved items cannot be removed, reduced below reserved quantities or customized. Add a separate line and coordinate changes with the kitchen manually");
      }
      await transaction.orderItem.update({
        where: { id: itemId },
        data: { quantity: input.quantity, lineTotal: money(item.unitPrice).times(input.quantity).toFixed(2) },
      });
    } else {
      const [pricedItem] = await priceItems(
        transaction,
        [{ ...input, productId: item.productId }],
        lockedOrder.type,
      );
      await transaction.orderItemAddon.deleteMany({ where: { orderItemId: itemId } });
      await transaction.orderItem.update({
        where: { id: itemId },
        data: pricedItemCreateData(pricedItem!),
      });
    }
    await recalculateOrder(transaction, id);
    return loadOrderDetail(transaction, id);
  });
  sendSuccessResponse(response, order, "Item updated");
}

export async function removeOrderItem(request: Request, response: Response) {
  const { id, itemId } = validParams<ItemParams>(request);
  const order = await prisma.$transaction(async (transaction) => {
    const lockedOrder = await lockOrder(transaction, id);
    assertOrderEditable(lockedOrder);
    if (!lockedOrder.items.some((orderItem) => orderItem.id === itemId))
      throw ApiError.notFound("Order item");
    if (lockedOrder.items.some((orderItem) => orderItem.id === itemId && orderItem.kitchenQuantity > 0))
      throw ApiError.conflict("Kitchen-reserved items cannot be removed. Coordinate cancellation with the kitchen manually");
    if (lockedOrder.items.length === 1) {
      throw ApiError.conflict("An order needs at least one item. Cancel the order instead.");
    }
    await transaction.orderItem.delete({ where: { id: itemId } });
    await recalculateOrder(transaction, id);
    return loadOrderDetail(transaction, id);
  });
  sendSuccessResponse(response, order, "Item removed");
}

export async function setOrderDiscount(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<SetDiscountInput>(request);
  const user = currentUser(request);
  const order = await prisma.$transaction(async (transaction) => {
    const lockedOrder = await lockOrder(transaction, id);
    assertOrderEditable(lockedOrder);
    if (input.discount)
      await assertDiscountAllowed(transaction, user.role, input.discount, lockedOrder.subtotal);
    await transaction.order.update({
      where: { id },
      data: {
        discountType: input.discount?.type ?? null,
        discountValue: input.discount?.value ?? null,
        discountReason: input.discount?.reason ?? null,
      },
    });
    const updated = await recalculateOrder(transaction, id);
    const action = input.discount ? "order.discount_applied" : "order.discount_removed";
    const metadata = {
      orderNumber: lockedOrder.orderNumber,
      ...(input.discount ?? {}),
      discountAmount: updated.discountAmount.toFixed(2),
    };
    await audit(request, action, "Order", id, metadata, transaction);
    return loadOrderDetail(transaction, id);
  });
  sendSuccessResponse(response, order, "Discount updated");
}

// ─── Status changes ──────────────────────────────────────────────────────────

export async function holdOrder(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const order = await prisma.$transaction(async (transaction) => {
    const lockedOrder = await lockOrder(transaction, id);
    if (lockedOrder.status !== "OPEN") throw ApiError.conflict("Only open orders can be held");
    await transaction.order.update({ where: { id }, data: { status: "HELD", heldAt: new Date() } });
    await recordStatusChange(transaction, id, "OPEN", "HELD", currentUser(request).id);
    return loadOrderDetail(transaction, id);
  });
  sendSuccessResponse(response, order, "Order held");
}

export async function resumeOrder(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const order = await prisma.$transaction(async (transaction) => {
    const lockedOrder = await lockOrder(transaction, id);
    if (lockedOrder.status !== "HELD") throw ApiError.conflict("Only held orders can be resumed");
    await transaction.order.update({ where: { id }, data: { status: "OPEN", heldAt: null } });
    await recordStatusChange(transaction, id, "HELD", "OPEN", currentUser(request).id);
    return loadOrderDetail(transaction, id);
  });
  sendSuccessResponse(response, order, "Order resumed");
}

/** Cancelling requires the orders:cancel permission (route) and no un-refunded payments. */
export async function cancelOrder(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<CancelOrderInput>(request);
  const user = currentUser(request);
  const order = await prisma.$transaction(async (transaction) => {
    const lockedOrder = await lockOrder(transaction, id);
    assertOrderActive(lockedOrder);
    if (netPaid(lockedOrder).gt(0)) {
      throw ApiError.conflict("Refund all payments on this order before cancelling it");
    }
    await transaction.order.update({
      where: { id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelledById: user.id,
        cancelReason: input.reason,
      },
    });
    await recordStatusChange(
      transaction,
      id,
      lockedOrder.status,
      "CANCELLED",
      user.id,
      input.reason,
    );
    const metadata = {
      orderNumber: lockedOrder.orderNumber,
      total: lockedOrder.total.toFixed(2),
      reason: input.reason,
    };
    await audit(request, "order.cancelled", "Order", id, metadata, transaction);
    return loadOrderDetail(transaction, id);
  });
  sendSuccessResponse(response, order, "Order cancelled");
}

/** Completes an order whose balance is zero (e.g. fully discounted). Paid orders complete automatically. */
export async function completeOrder(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const order = await prisma.$transaction(async (transaction) => {
    const lockedOrder = await lockOrder(transaction, id);
    assertOrderActive(lockedOrder);
    if (!lockedOrder.items.length) throw ApiError.conflict("The order has no items");
    if (netPaid(lockedOrder).lt(money(lockedOrder.total))) {
      throw ApiError.conflict("The order still has a balance due. Record payment to complete it.");
    }
    await transaction.order.update({
      where: { id },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    await recordStatusChange(
      transaction,
      id,
      lockedOrder.status,
      "COMPLETED",
      currentUser(request).id,
    );
    return loadOrderDetail(transaction, id);
  });
  sendSuccessResponse(response, order, "Order completed");
}

// ─── Tables, merges and bill splits ──────────────────────────────────────────

export async function transferOrderTable(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const { tableId } = validBody<TransferTableInput>(request);
  const order = await withTableAssignmentGuard(() =>
    prisma.$transaction(async (transaction) => {
      const lockedOrder = await lockOrder(transaction, id);
      assertOrderActive(lockedOrder);
      if (lockedOrder.type !== "DINE_IN") {
        throw ApiError.conflict("Only dine-in orders can be moved between tables");
      }
      if (lockedOrder.tableId === tableId) {
        throw ApiError.badRequest("The order is already at this table");
      }
      const table = await assertTableAvailable(transaction, tableId, id);
      await transaction.order.update({ where: { id }, data: { tableId } });
      const metadata = {
        orderNumber: lockedOrder.orderNumber,
        fromTableId: lockedOrder.tableId,
        toTableId: tableId,
        toTable: table.name,
      };
      await audit(request, "order.table_transferred", "Order", id, metadata, transaction);
      return loadOrderDetail(transaction, id);
    }),
  );
  sendSuccessResponse(response, order, "Order moved");
}

/** Moves every item of the source order into this order; the source becomes MERGED and frees its table. */
export async function mergeOrders(request: Request, response: Response) {
  const { id: targetOrderId } = validParams<IdParams>(request);
  const { sourceOrderId } = validBody<MergeOrderInput>(request);
  if (targetOrderId === sourceOrderId)
    throw ApiError.badRequest("Cannot merge an order into itself");
  const order = await prisma.$transaction(async (transaction) => {
    const [targetOrder, sourceOrder] = await lockOrderPair(
      transaction,
      targetOrderId,
      sourceOrderId,
    );
    assertOrderEditable(targetOrder);
    assertOrderEditable(sourceOrder);
    if ([targetOrder, sourceOrder].some((order) => order.items.some((item) => item.kitchenQuantity > 0)))
      throw ApiError.conflict("Orders with kitchen-reserved quantities cannot be merged or split. Coordinate with the kitchen manually");
    await transaction.orderItem.updateMany({
      where: { orderId: sourceOrderId },
      data: { orderId: targetOrderId },
    });
    await transaction.order.update({
      where: { id: sourceOrderId },
      data: { status: "MERGED", mergedIntoId: targetOrderId, tableId: null },
    });
    const note = `Merged into ${targetOrder.orderNumber}`;
    await recordStatusChange(
      transaction,
      sourceOrderId,
      sourceOrder.status,
      "MERGED",
      currentUser(request).id,
      note,
    );
    await recalculateOrder(transaction, sourceOrderId);
    await recalculateOrder(transaction, targetOrderId);
    const metadata = { target: targetOrder.orderNumber, source: sourceOrder.orderNumber };
    await audit(request, "order.merged", "Order", targetOrderId, metadata, transaction);
    return loadOrderDetail(transaction, targetOrderId);
  });
  sendSuccessResponse(response, order, "Orders merged");
}

/** Moves whole items or part of their quantity to another active order (bill splitting). */
export async function moveOrderItems(request: Request, response: Response) {
  const { id: sourceOrderId } = validParams<IdParams>(request);
  const { targetOrderId, items: moves } = validBody<MoveItemsInput>(request);
  if (targetOrderId === sourceOrderId) throw ApiError.badRequest("Choose a different order");
  const order = await prisma.$transaction(async (transaction) => {
    const [sourceOrder, targetOrder] = await lockOrderPair(
      transaction,
      sourceOrderId,
      targetOrderId,
    );
    assertOrderEditable(sourceOrder);
    assertOrderEditable(targetOrder);
    if ([sourceOrder, targetOrder].some((order) => order.items.some((item) => item.kitchenQuantity > 0)))
      throw ApiError.conflict("Orders with kitchen-reserved quantities cannot be merged or split. Coordinate with the kitchen manually");

    const remainingItemQuantities = new Map(
      sourceOrder.items.map((orderItem) => [orderItem.id, orderItem.quantity]),
    );
    for (const move of moves) {
      const availableQuantity = remainingItemQuantities.get(move.itemId);
      if (availableQuantity === undefined) throw ApiError.notFound("Order item");
      if (move.quantity > availableQuantity) {
        throw ApiError.badRequest("Cannot move more than the ordered quantity");
      }
      remainingItemQuantities.set(move.itemId, availableQuantity - move.quantity);
    }
    if (
      [...remainingItemQuantities.values()].every((remainingQuantity) => remainingQuantity === 0)
    ) {
      throw ApiError.conflict("Moving every item would empty the order. Merge the orders instead.");
    }

    for (const move of moves) {
      const item = await transaction.orderItem.findUniqueOrThrow({
        where: { id: move.itemId },
        include: { addons: true },
      });
      if (move.quantity === item.quantity) {
        await transaction.orderItem.update({
          where: { id: item.id },
          data: { orderId: targetOrderId },
        });
        continue;
      }
      // Partial move: shrink the original line and copy its price snapshot to the target order.
      const retainedQuantity = item.quantity - move.quantity;
      await transaction.orderItem.update({
        where: { id: item.id },
        data: {
          quantity: retainedQuantity,
          lineTotal: money(item.unitPrice).times(retainedQuantity).toFixed(2),
        },
      });
      const {
        id: _id,
        orderId: _orderId,
        createdAt: _createdAt,
        updatedAt: _updatedAt,
        addons,
        ...snapshot
      } = item;
      await transaction.orderItem.create({
        data: {
          ...snapshot,
          orderId: targetOrderId,
          quantity: move.quantity,
          lineTotal: money(item.unitPrice).times(move.quantity).toFixed(2),
          addons: {
            create: addons.map(
              ({ id: _addonId, orderItemId: _orderItemId, ...addonSnapshot }) => addonSnapshot,
            ),
          },
        },
      });
    }
    await recalculateOrder(transaction, sourceOrderId);
    await recalculateOrder(transaction, targetOrderId);
    const metadata = { from: sourceOrder.orderNumber, to: targetOrder.orderNumber, moves };
    await audit(request, "order.items_moved", "Order", sourceOrderId, metadata, transaction);
    return loadOrderDetail(transaction, sourceOrderId);
  });
  sendSuccessResponse(response, order, "Items moved");
}
