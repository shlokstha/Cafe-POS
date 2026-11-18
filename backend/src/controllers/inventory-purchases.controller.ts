import { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  currentUser,
  sendCreatedResponse,
  validBody,
  validQuery,
  sendPaginatedResponse,
  sendSuccessResponse,
  validParams,
  type IdParams,
} from "../lib/http.js";
import { toMoneyString } from "../lib/money.js";
import { paginate } from "../lib/validation.js";
import { calculatePurchaseTotal } from "../lib/inventory-purchases.js";
import {
  inventoryPurchaseInclude as purchaseRelations,
  toInventoryPurchaseDto,
  toPurchaseDate,
  type CreateInventoryPurchaseInput,
  type InventoryPurchaseListQuery,
  type UpdateInventoryPurchaseInput,
} from "../models/inventory-purchases.model.js";

export async function listInventoryPurchases(request: Request, response: Response) {
  const inventoryPurchaseQuery = validQuery<InventoryPurchaseListQuery>(request);
  const where: Prisma.InventoryPurchaseWhereInput = {
    ...(inventoryPurchaseQuery.paymentMethod ? { paymentMethod: inventoryPurchaseQuery.paymentMethod } : {}),
    ...(inventoryPurchaseQuery.from || inventoryPurchaseQuery.to
      ? {
          purchaseDate: {
            ...(inventoryPurchaseQuery.from ? { gte: toPurchaseDate(inventoryPurchaseQuery.from) } : {}),
            ...(inventoryPurchaseQuery.to ? { lte: toPurchaseDate(inventoryPurchaseQuery.to) } : {}),
          },
        }
      : {}),
    ...(inventoryPurchaseQuery.search
      ? {
          OR: [
            { itemName: { contains: inventoryPurchaseQuery.search, mode: "insensitive" } },
            { vendor: { contains: inventoryPurchaseQuery.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [matchingInventoryPurchases, total, filteredPurchaseTotals, allTimePurchaseTotals] = await prisma.$transaction(
    [
      prisma.inventoryPurchase.findMany({
        where,
        include: purchaseRelations,
        orderBy: [{ [inventoryPurchaseQuery.sortBy]: inventoryPurchaseQuery.sortOrder }, { createdAt: "desc" }, { id: "asc" }],
        ...paginate(inventoryPurchaseQuery),
      }),
      prisma.inventoryPurchase.count({ where }),
      prisma.inventoryPurchase.aggregate({ where, _sum: { totalCost: true } }),
      prisma.inventoryPurchase.aggregate({ _sum: { totalCost: true } }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
  sendPaginatedResponse(response, matchingInventoryPurchases.map(toInventoryPurchaseDto), total, inventoryPurchaseQuery, "Inventory purchases retrieved", {
    totalCost: toMoneyString(filteredPurchaseTotals._sum.totalCost),
    allTimeTotalCost: toMoneyString(allTimePurchaseTotals._sum.totalCost),
  });
}

export async function updateInventoryPurchase(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateInventoryPurchaseInput>(request);
  const purchase = await prisma.$transaction(async (transaction) => {
    // Acquire the row lock BEFORE reading either operand: concurrent partial
    // changes must calculate from the latest committed quantity and unit cost.
    await transaction.$queryRaw`SELECT "id" FROM "InventoryPurchase" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const existing = await transaction.inventoryPurchase.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound("Inventory purchase");
    const totalCost = calculatePurchaseTotal(
      input.quantity ?? existing.quantity.toString(),
      input.unitCost ?? existing.unitCost.toFixed(2),
    );
    const updatedPurchase = await transaction.inventoryPurchase.update({
      where: { id },
      data: {
        ...input,
        totalCost,
        ...(input.purchaseDate ? { purchaseDate: toPurchaseDate(input.purchaseDate) } : {}),
      },
      include: purchaseRelations,
    });
    await audit(
      request,
      "inventory-purchase.updated",
      "InventoryPurchase",
      id,
      {
        fields: Object.keys(input),
        from: existing.totalCost.toFixed(2),
        to: totalCost,
      },
      transaction,
    );
    return updatedPurchase;
  });
  sendSuccessResponse(response, toInventoryPurchaseDto(purchase), "Inventory purchase updated");
}

export async function deleteInventoryPurchase(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT "id" FROM "InventoryPurchase" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const existing = await transaction.inventoryPurchase.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound("Inventory purchase");
    await transaction.inventoryPurchase.delete({ where: { id } });
    await audit(
      request,
      "inventory-purchase.deleted",
      "InventoryPurchase",
      id,
      {
        itemName: existing.itemName,
        totalCost: existing.totalCost.toFixed(2),
      },
      transaction,
    );
  });
  sendSuccessResponse(response, null, "Inventory purchase deleted");
}

export async function createInventoryPurchase(request: Request, response: Response) {
  const input = validBody<CreateInventoryPurchaseInput>(request);
  const totalCost = calculatePurchaseTotal(input.quantity, input.unitCost);
  const purchase = await prisma.$transaction(async (transaction) => {
    const createdPurchase = await transaction.inventoryPurchase.create({
      data: {
        ...input,
        unit: input.unit ?? "",
        totalCost,
        purchaseDate: toPurchaseDate(input.purchaseDate),
        createdById: currentUser(request).id,
      },
      include: purchaseRelations,
    });
    await audit(
      request,
      "inventory-purchase.created",
      "InventoryPurchase",
      createdPurchase.id,
      { itemName: createdPurchase.itemName, totalCost },
      transaction,
    );
    return createdPurchase;
  });
  sendCreatedResponse(response, toInventoryPurchaseDto(purchase), "Inventory purchase recorded");
}
