import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  sendCreated,
  sendPage,
  sendSuccess,
  validBody,
  validParams,
  validQuery,
  type IdParams,
} from "../lib/http.js";
import { paginate } from "../lib/validation.js";
import {
  toTableDto,
  withActiveOrder as include,
  type CreateTableInput,
  type TableListQuery,
  type UpdateTableInput,
} from "../models/tables.model.js";

async function assertUniqueName(name: string, excludeId?: string) {
  const clash = await prisma.restaurantTable.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (clash) {
    throw ApiError.conflict("A table with this name already exists", [
      { field: "name", message: "Must be unique" },
    ]);
  }
}

export async function list(req: Request, res: Response) {
  const query = validQuery<TableListQuery>(req);
  const where: Prisma.RestaurantTableWhereInput = {
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.section ? { section: query.section } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { section: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.restaurantTable.findMany({
      where,
      include,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { name: "asc" }],
      ...paginate(query),
    }),
    prisma.restaurantTable.count({ where }),
  ]);
  sendPage(res, rows.map(toTableDto), total, query, "Tables retrieved successfully");
}

/** Floor view for the POS: every active table with its occupancy. */
export async function floor(_req: Request, res: Response) {
  const rows = await prisma.restaurantTable.findMany({
    where: { isActive: true },
    include,
    orderBy: [{ section: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
  });
  sendSuccess(res, rows.map(toTableDto), "Floor retrieved");
}

export async function sections(_req: Request, res: Response) {
  const rows = await prisma.restaurantTable.findMany({
    where: { section: { not: null } },
    distinct: ["section"],
    select: { section: true },
    orderBy: { section: "asc" },
  });
  sendSuccess(
    res,
    rows.map((r) => r.section as string),
    "Sections retrieved",
  );
}

export async function create(req: Request, res: Response) {
  const input = validBody<CreateTableInput>(req);
  await assertUniqueName(input.name);
  const table = await prisma.restaurantTable.create({ data: input, include });
  await audit(req, "table.created", "RestaurantTable", table.id, { name: table.name });
  sendCreated(res, toTableDto(table), "Table created");
}

export async function update(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateTableInput>(req);
  const existing = await prisma.restaurantTable.findUnique({ where: { id }, include });
  if (!existing) throw ApiError.notFound("Table");
  if (input.name) await assertUniqueName(input.name, id);
  if (input.isActive === false && existing.orders.length > 0) {
    throw ApiError.conflict(
      "This table has an active order. Settle or move it before deactivating the table.",
    );
  }
  const table = await prisma.restaurantTable.update({ where: { id }, data: input, include });
  await audit(req, "table.updated", "RestaurantTable", id, { fields: Object.keys(input) });
  sendSuccess(res, toTableDto(table), "Table updated");
}
