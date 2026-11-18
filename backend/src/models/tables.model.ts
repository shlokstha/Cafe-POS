import type { Floor, Order, Prisma, RestaurantTable } from "@prisma/client";
import { z } from "zod";
import { toMoneyString } from "../lib/money.js";
import { listQuerySchema, optionalText, queryBoolean, updateSchema } from "../lib/validation.js";

export const tableListQuerySchema = listQuerySchema(
  ["name", "section", "capacity", "sortOrder", "createdAt"],
  "sortOrder",
).extend({
  section: z.string().max(60).optional(),
  isActive: queryBoolean.optional(),
});
export type TableListQuery = z.infer<typeof tableListQuerySchema>;

export const createTableSchema = z.object({
  name: z.string().trim().min(1, "Table name or number is required").max(40),
  section: optionalText(60),
  capacity: z.coerce.number().int().min(1, "Capacity must be at least 1").max(100),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
});
export type CreateTableInput = z.infer<typeof createTableSchema>;

export const updateTableSchema = updateSchema(createTableSchema);
export type UpdateTableInput = z.infer<typeof updateTableSchema>;

// ─── DTO ─────────────────────────────────────────────────────────────────────

type ActiveOrder = Pick<
  Order,
  "id" | "orderNumber" | "status" | "total" | "guestCount" | "createdAt"
>;

export function toTableDto(table: RestaurantTable & { orders?: ActiveOrder[]; floor: Pick<Floor, "isActive"> | null }) {
  const activeOrder = table.orders?.[0];
  return {
    id: table.id,
    name: table.name,
    section: table.section,
    floorIsActive: table.floor?.isActive ?? true,
    capacity: table.capacity,
    isActive: table.isActive,
    sortOrder: table.sortOrder,
    isOccupied: Boolean(activeOrder),
    activeOrder: activeOrder
      ? {
          id: activeOrder.id,
          orderNumber: activeOrder.orderNumber,
          status: activeOrder.status,
          total: toMoneyString(activeOrder.total),
          guestCount: activeOrder.guestCount,
          createdAt: activeOrder.createdAt,
        }
      : null,
    createdAt: table.createdAt,
    updatedAt: table.updatedAt,
  };
}

/** Includes the (at most one) active order per table. */
export const withActiveOrder = {
  floor: { select: { isActive: true } },
  orders: {
    where: { status: { in: ["OPEN", "HELD"] } },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      total: true,
      guestCount: true,
      createdAt: true,
    },
    take: 1,
  },
} satisfies Prisma.RestaurantTableInclude;
