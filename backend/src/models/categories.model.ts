import type { Category, Prisma } from "@prisma/client";
import { z } from "zod";
import {
  assetUrl,
  listQuerySchema,
  optionalText,
  queryBoolean,
  updateSchema,
} from "../lib/validation.js";

// ─── Request schemas ─────────────────────────────────────────────────────────

export const categoryListQuerySchema = listQuerySchema(
  ["name", "displayOrder", "createdAt", "updatedAt"],
  "displayOrder",
).extend({
  isActive: queryBoolean.optional(),
  archived: queryBoolean.optional().default(false),
});
export type CategoryListQuery = z.infer<typeof categoryListQuerySchema>;

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(80),
  description: optionalText(500),
  imageUrl: assetUrl,
  displayOrder: z.coerce.number().int().min(0).max(100000).default(0),
  isActive: z.boolean().default(true),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = updateSchema(createCategorySchema);
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const moveProductsSchema = z.object({
  targetCategoryId: z.uuid("Choose a target category"),
  /** Specific products to move; omit to move every non-archived product. */
  productIds: z.array(z.uuid()).max(500).optional(),
});
export type MoveProductsInput = z.infer<typeof moveProductsSchema>;

// ─── Response shape ──────────────────────────────────────────────────────────

/** Counts only non-archived products. */
export const categoryInclude = {
  _count: { select: { products: { where: { archivedAt: null } } } },
} satisfies Prisma.CategoryInclude;

export function toCategoryDto(category: Category & { _count: { products: number } }) {
  return {
    id: category.id,
    name: category.name,
    description: category.description,
    imageUrl: category.imageUrl,
    displayOrder: category.displayOrder,
    isActive: category.isActive,
    archivedAt: category.archivedAt,
    productCount: category._count.products,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

/** Lower-cased name used for case-insensitive uniqueness among non-archived categories. */
export const categoryNameKey = (name: string) => name.trim().toLowerCase();
