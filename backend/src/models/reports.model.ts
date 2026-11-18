import { z } from "zod";
import { orderTypeSchema } from "../lib/validation.js";

// Report periods require real calendar days, not just YYYY-MM-DD-shaped text.
const dateOnly = z.iso.date();

const orderType = orderTypeSchema;

export const rangeQuerySchema = z
  .object({
    /** Business days (YYYY-MM-DD) in the configured time zone; both default to today. */
    from: dateOnly.optional(),
    to: dateOnly.optional(),
    orderType: orderType.optional(),
  })
  .refine((reportQuery) => !reportQuery.from || !reportQuery.to || reportQuery.from <= reportQuery.to, {
    path: ["to"],
    message: "End date must be on or after start date",
  });
export type RangeQuery = z.infer<typeof rangeQuerySchema>;

export const salesQuerySchema = z
  .object({
    from: dateOnly.optional(),
    to: dateOnly.optional(),
    orderType: orderType.optional(),
    groupBy: z.enum(["day", "week", "month"]).default("day"),
  })
  .refine((reportQuery) => !reportQuery.from || !reportQuery.to || reportQuery.from <= reportQuery.to, {
    path: ["to"],
    message: "End date must be on or after start date",
  });
export type SalesQuery = z.infer<typeof salesQuerySchema>;

export const productReportQuerySchema = z.object({
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  orderType: orderType.optional(),
  categoryId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
});
export type ProductReportQuery = z.infer<typeof productReportQuerySchema>;
