import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import { ApiError, sendCreated, sendSuccess, validBody, validParams, type IdParams } from "../lib/http.js";
import { floorInclude, toFloorDto, type CreateFloorInput, type UpdateFloorInput } from "../models/floors.model.js";

export async function list(_req: Request, res: Response) {
  const rows = await prisma.floor.findMany({ include: floorInclude, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  sendSuccess(res, rows.map(toFloorDto), "Floors retrieved");
}
export async function create(req: Request, res: Response) {
  const input = validBody<CreateFloorInput>(req);
  const floor = await prisma.$transaction(async (tx) => {
    const row = await tx.floor.create({ data: { ...input, nameKey: input.name.toLowerCase() }, include: floorInclude });
    await audit(req, "floor.created", "Floor", row.id, { name: row.name }, tx);
    return row;
  });
  sendCreated(res, toFloorDto(floor), "Floor created");
}

export async function update(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateFloorInput>(req);
  const floor = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Floor" WHERE "id" = ${id}::uuid FOR UPDATE`;
    if (!rows.length) throw ApiError.notFound("Floor");
    if (input.isActive === false) {
      const busy = await tx.order.findFirst({
        where: { status: { in: ["OPEN", "HELD"] }, table: { floor: { id } } },
        select: { id: true },
      });
      if (busy) {
        throw ApiError.conflict("This floor has active orders. Settle or move them before deactivating the floor.");
      }
    }
    const row = await tx.floor.update({
      where: { id },
      data: { ...input, ...(input.name !== undefined ? { nameKey: input.name.toLowerCase() } : {}) },
      include: floorInclude,
    });
    await audit(req, "floor.updated", "Floor", id, { fields: Object.keys(input) }, tx);
    return row;
  });
  sendSuccess(res, toFloorDto(floor), "Floor updated");
}
