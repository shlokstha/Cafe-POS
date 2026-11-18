import { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  currentUser,
  sendCreated,
  validBody,
  validQuery,
  sendPage,
  sendSuccess,
  validParams,
  type IdParams,
} from "../lib/http.js";
import { toMoneyString } from "../lib/money.js";
import { paginate } from "../lib/validation.js";
import { calculatePurchaseTotal } from "../lib/inventory-purchases.js";
import {
  inventoryPurchaseInclude as include,
  toInventoryPurchaseDto,
  toPurchaseDate,
  type CreateInventoryPurchaseInput,
  type InventoryPurchaseListQuery,
  type UpdateInventoryPurchaseInput,
} from "../models/inventory-purchases.model.js";

export async function list(req: Request, res: Response) {
  const query = validQuery<InventoryPurchaseListQuery>(req);
  const where: Prisma.InventoryPurchaseWhereInput = {
    ...(query.paymentMethod ? { paymentMethod: query.paymentMethod } : {}),
    ...(query.from || query.to
      ? {
          purchaseDate: {
            ...(query.from ? { gte: toPurchaseDate(query.from) } : {}),
            ...(query.to ? { lte: toPurchaseDate(query.to) } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { itemName: { contains: query.search, mode: "insensitive" } },
            { vendor: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [rows, total, filtered, allTime] = await prisma.$transaction(
    [
      prisma.inventoryPurchase.findMany({
        where,
        include,
        orderBy: [{ [query.sortBy]: query.sortOrder }, { createdAt: "desc" }, { id: "asc" }],
        ...paginate(query),
      }),
      prisma.inventoryPurchase.count({ where }),
      prisma.inventoryPurchase.aggregate({ where, _sum: { totalCost: true } }),
      prisma.inventoryPurchase.aggregate({ _sum: { totalCost: true } }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
  sendPage(res, rows.map(toInventoryPurchaseDto), total, query, "Inventory purchases retrieved", {
    totalCost: toMoneyString(filtered._sum.totalCost),
    allTimeTotalCost: toMoneyString(allTime._sum.totalCost),
  });
}

export async function update(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateInventoryPurchaseInput>(req);
  const purchase = await prisma.$transaction(async (tx) => {
    // Acquire the row lock BEFORE reading either operand: concurrent partial
    // changes must calculate from the latest committed quantity and unit cost.
    await tx.$queryRaw`SELECT "id" FROM "InventoryPurchase" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const existing = await tx.inventoryPurchase.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound("Inventory purchase");
    const totalCost = calculatePurchaseTotal(
      input.quantity ?? existing.quantity.toString(),
      input.unitCost ?? existing.unitCost.toFixed(2),
    );
    const row = await tx.inventoryPurchase.update({
      where: { id },
      data: {
        ...input,
        totalCost,
        ...(input.purchaseDate ? { purchaseDate: toPurchaseDate(input.purchaseDate) } : {}),
      },
      include,
    });
    await audit(
      req,
      "inventory-purchase.updated",
      "InventoryPurchase",
      id,
      {
        fields: Object.keys(input),
        from: existing.totalCost.toFixed(2),
        to: totalCost,
      },
      tx,
    );
    return row;
  });
  sendSuccess(res, toInventoryPurchaseDto(purchase), "Inventory purchase updated");
}

export async function remove(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "InventoryPurchase" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const existing = await tx.inventoryPurchase.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound("Inventory purchase");
    await tx.inventoryPurchase.delete({ where: { id } });
    await audit(
      req,
      "inventory-purchase.deleted",
      "InventoryPurchase",
      id,
      {
        itemName: existing.itemName,
        totalCost: existing.totalCost.toFixed(2),
      },
      tx,
    );
  });
  sendSuccess(res, null, "Inventory purchase deleted");
}

export async function create(req: Request, res: Response) {
  const input = validBody<CreateInventoryPurchaseInput>(req);
  const totalCost = calculatePurchaseTotal(input.quantity, input.unitCost);
  const purchase = await prisma.$transaction(async (tx) => {
    const row = await tx.inventoryPurchase.create({
      data: {
        ...input,
        unit: input.unit ?? "",
        totalCost,
        purchaseDate: toPurchaseDate(input.purchaseDate),
        createdById: currentUser(req).id,
      },
      include,
    });
    await audit(
      req,
      "inventory-purchase.created",
      "InventoryPurchase",
      row.id,
      { itemName: row.itemName, totalCost },
      tx,
    );
    return row;
  });
  sendCreated(res, toInventoryPurchaseDto(purchase), "Inventory purchase recorded");
}
