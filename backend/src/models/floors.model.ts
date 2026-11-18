import type { Floor, Prisma } from "@prisma/client";
import { z } from "zod";
import { updateSchema } from "../lib/validation.js";

export const createFloorSchema = z.object({
  name: z.string().trim().min(1, "Floor name is required").max(60),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10000).default(0),
});
export const updateFloorSchema = updateSchema(createFloorSchema);
export type CreateFloorInput = z.infer<typeof createFloorSchema>;
export type UpdateFloorInput = z.infer<typeof updateFloorSchema>;
export const floorInclude = { _count: { select: { tables: true } } } satisfies Prisma.FloorInclude;
export function toFloorDto(floor: Floor & { _count: { tables: number } }) {
  return {
    id: floor.id, name: floor.name, isActive: floor.isActive, sortOrder: floor.sortOrder,
    tableCount: floor._count.tables, createdAt: floor.createdAt, updatedAt: floor.updatedAt,
  };
}
