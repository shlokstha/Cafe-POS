import { z } from "zod";

/** Reusable Zod pieces for request validation. */

export const uuidParam = z.object({ id: z.uuid("Invalid id") });

/** Non-negative money amount with at most 2 decimals, accepted as number or string. */
export const moneySchema = z
  .union([z.number(), z.string().trim()])
  .transform((value) => String(value))
  .refine((value) => /^\d{1,10}(\.\d{1,2})?$/.test(value), {
    message: "Must be a non-negative amount with at most 2 decimal places",
  });

export const positiveMoneySchema = moneySchema.refine((value) => Number(value) > 0, {
  message: "Must be greater than zero",
});

export const percentSchema = z
  .union([z.number(), z.string().trim()])
  .transform((value) => String(value))
  .refine((value) => /^\d{1,3}(\.\d{1,2})?$/.test(value) && Number(value) <= 100, {
    message: "Must be a percentage between 0 and 100 with at most 2 decimals",
  });

export const optionalText = (maximumLength: number) =>
  z
    .string()
    .trim()
    .max(maximumLength)
    .optional()
    .nullable()
    .transform((value) => (value === "" ? null : value));

export const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

/** Image or file URL produced by the upload endpoint, or an absolute http(s) URL. */
export const assetUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value.startsWith("/uploads/") || /^https?:\/\//.test(value), "Invalid file URL")
  .optional()
  .nullable()
  .or(z.literal("").transform(() => null));

export const orderTypeSchema = z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY"]);
export const paymentMethodSchema = z.enum(["CASH", "CARD", "QR", "WALLET", "OTHER"]);

type SchemaWithoutDefault<T> = T extends z.ZodDefault<infer Inner> ? Inner : T;

/**
 * PATCH version of a create schema: every field becomes optional and fields the client
 * leaves out stay out. (Zod's own `.partial()` still applies `.default()` values, which
 * would silently reset fields such as `isActive` or `displayOrder` on every edit.)
 */
export function updateSchema<S extends z.ZodRawShape>(schema: z.ZodObject<S>) {
  const shape: Record<string, z.ZodType> = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    shape[key] = z.optional(field instanceof z.ZodDefault ? field.unwrap() : field);
  }
  return z.object(shape as { [K in keyof S]: z.ZodOptional<SchemaWithoutDefault<S[K]>> });
}

/** Query-string boolean: accepts "true"/"false". */
export const queryBoolean = z.enum(["true", "false"]).transform((value) => value === "true");

// ─── Lists ───────────────────────────────────────────────────────────────────

/**
 * Pagination, search and sorting for list endpoints. Sort fields are whitelisted
 * so arbitrary client input never reaches Prisma's orderBy.
 */
export function listQuerySchema<const T extends readonly [string, ...string[]]>(
  sortFields: T,
  defaultSort: T[number],
  defaultOrder: "asc" | "desc" = "asc",
) {
  return z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(100).optional(),
    sortBy: z.enum(sortFields).default(defaultSort),
    sortOrder: z.enum(["asc", "desc"]).default(defaultOrder),
  });
}

/** Prisma skip/take for a page. */
export function paginate(query: { page: number; limit: number }) {
  return { skip: (query.page - 1) * query.limit, take: query.limit };
}
