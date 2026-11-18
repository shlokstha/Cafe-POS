import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import { ApiError, sendCreatedResponse, sendSuccessResponse, validBody, validParams, type IdParams } from "../lib/http.js";
import { floorInclude, toFloorDto, type CreateFloorInput, type UpdateFloorInput } from "../models/floors.model.js";

export async function listFloors(_request: Request, response: Response) {
  const floors = await prisma.floor.findMany({ include: floorInclude, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  sendSuccessResponse(response, floors.map(toFloorDto), "Floors retrieved");
}
export async function createFloor(request: Request, response: Response) {
  const input = validBody<CreateFloorInput>(request);
  const floor = await prisma.$transaction(async (transaction) => {
    const createdFloor = await transaction.floor.create({ data: { ...input, nameKey: input.name.toLowerCase() }, include: floorInclude });
    await audit(request, "floor.created", "Floor", createdFloor.id, { name: createdFloor.name }, transaction);
    return createdFloor;
  });
  sendCreatedResponse(response, toFloorDto(floor), "Floor created");
}

export async function updateFloor(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateFloorInput>(request);
  const floor = await prisma.$transaction(async (transaction) => {
    const lockedFloors = await transaction.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Floor" WHERE "id" = ${id}::uuid FOR UPDATE`;
    if (!lockedFloors.length) throw ApiError.notFound("Floor");
    if (input.isActive === false) {
      const activeFloorOrder = await transaction.order.findFirst({
        where: { status: { in: ["OPEN", "HELD"] }, table: { floor: { id } } },
        select: { id: true },
      });
      if (activeFloorOrder) {
        throw ApiError.conflict("This floor has active orders. Settle or move them before deactivating the floor.");
      }
    }
    const updatedFloor = await transaction.floor.update({
      where: { id },
      data: { ...input, ...(input.name !== undefined ? { nameKey: input.name.toLowerCase() } : {}) },
      include: floorInclude,
    });
    await audit(request, "floor.updated", "Floor", id, { fields: Object.keys(input) }, transaction);
    return updatedFloor;
  });
  sendSuccessResponse(response, toFloorDto(floor), "Floor updated");
}
