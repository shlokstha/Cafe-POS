import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma, type TransactionClient } from "../db.js";
import { audit } from "../lib/audit.js";
import { assertFloorAssignment } from "../lib/floors.js";
import {
  ApiError,
  sendCreatedResponse,
  sendPaginatedResponse,
  sendSuccessResponse,
  validBody,
  validParams,
  validQuery,
  type IdParams,
} from "../lib/http.js";
import { paginate } from "../lib/validation.js";
import {
  toTableDto,
  withActiveOrder as tableRelations,
  type CreateTableInput,
  type TableListQuery,
  type UpdateTableInput,
} from "../models/tables.model.js";

async function assertUniqueTableName(transaction: TransactionClient, name: string, excludeId?: string) {
  const conflictingTable = await transaction.restaurantTable.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (conflictingTable) {
    throw ApiError.conflict("A table with this name already exists", [
      { field: "name", message: "Must be unique" },
    ]);
  }
}

export async function listTables(request: Request, response: Response) {
  const tableQuery = validQuery<TableListQuery>(request);
  const where: Prisma.RestaurantTableWhereInput = {
    ...(tableQuery.isActive !== undefined ? { isActive: tableQuery.isActive } : {}),
    ...(tableQuery.section ? { section: tableQuery.section } : {}),
    ...(tableQuery.search
      ? {
          OR: [
            { name: { contains: tableQuery.search, mode: "insensitive" } },
            { section: { contains: tableQuery.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [matchingTables, total] = await prisma.$transaction([
    prisma.restaurantTable.findMany({
      where,
      include: tableRelations,
      orderBy: [{ [tableQuery.sortBy]: tableQuery.sortOrder }, { name: "asc" }],
      ...paginate(tableQuery),
    }),
    prisma.restaurantTable.count({ where }),
  ]);
  sendPaginatedResponse(response, matchingTables.map(toTableDto), total, tableQuery, "Tables retrieved successfully");
}

/** Floor view for the POS: every active table with its occupancy. */
export async function getTableFloorView(_request: Request, response: Response) {
  const activeTables = await prisma.restaurantTable.findMany({
    where: { isActive: true, OR: [{ section: null }, { floor: { isActive: true } }] },
    include: tableRelations,
    orderBy: [{ section: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
  });
  sendSuccessResponse(response, activeTables.map(toTableDto), "Floor retrieved");
}

export async function listTableSections(_request: Request, response: Response) {
  const tableSections = await prisma.restaurantTable.findMany({
    where: { section: { not: null } },
    distinct: ["section"],
    select: { section: true },
    orderBy: { section: "asc" },
  });
  sendSuccessResponse(
    response,
    tableSections.map((tableSection) => tableSection.section as string),
    "Sections retrieved",
  );
}

export async function createTable(request: Request, response: Response) {
  const input = validBody<CreateTableInput>(request);
  const table = await prisma.$transaction(async (transaction) => {
    await assertUniqueTableName(transaction, input.name);
    await assertFloorAssignment(transaction, input.section);
    const createdTable = await transaction.restaurantTable.create({ data: input, include: tableRelations });
    await audit(request, "table.created", "RestaurantTable", createdTable.id, { name: createdTable.name }, transaction);
    return createdTable;
  });
  sendCreatedResponse(response, toTableDto(table), "Table created");
}

export async function updateTable(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateTableInput>(request);
  const table = await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT "id" FROM "RestaurantTable" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const existing = await transaction.restaurantTable.findUnique({ where: { id }, include: tableRelations });
    if (!existing) throw ApiError.notFound("Table");
    if (input.name) await assertUniqueTableName(transaction, input.name, id);
    if (input.section !== undefined) {
      await assertFloorAssignment(transaction, input.section, input.section === existing.section);
    }
    if (input.isActive === false && existing.orders.length > 0) {
      throw ApiError.conflict(
        "This table has an active order. Settle or move it before deactivating the table.",
      );
    }
    const updatedTable = await transaction.restaurantTable.update({ where: { id }, data: input, include: tableRelations });
    await audit(request, "table.updated", "RestaurantTable", id, { fields: Object.keys(input) }, transaction);
    return updatedTable;
  });
  sendSuccessResponse(response, toTableDto(table), "Table updated");
}
