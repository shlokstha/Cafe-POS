import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { toMoneyString } from "../lib/money.js";
import {
  assetUrl,
  listQuerySchema,
  moneySchema,
  optionalText,
  orderTypeSchema,
  queryBoolean,
} from "../lib/validation.js";

export const productListQuerySchema = listQuerySchema(
  ["name", "basePrice", "displayOrder", "createdAt", "updatedAt"],
  "name",
).extend({
  categoryId: z.uuid().optional(),
  isActive: queryBoolean.optional(),
  isAvailable: queryBoolean.optional(),
  archived: queryBoolean.optional().default(false),
});
export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const catalogQuerySchema = z.object({ orderType: orderTypeSchema.optional() });
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;

const inlineVariantSchema = z.object({
  name: z.string().trim().min(1, "Variant name is required").max(80),
  price: moneySchema,
  isDefault: z.boolean().default(false),
});

const productFields = {
  name: z.string().trim().min(1, "Product name is required").max(120),
  description: optionalText(1000),
  imageUrl: assetUrl,
  sku: optionalText(40),
  categoryId: z.uuid("Choose a category"),
  basePrice: moneySchema,
  pricingMode: z.enum(["BASE_PRICE", "VARIANT_REQUIRED"]).default("BASE_PRICE"),
  isTaxable: z.boolean().default(true),
  availableOrderTypes: z
    .array(orderTypeSchema)
    .min(1, "Select at least one order type")
    .default(["DINE_IN", "TAKEAWAY", "DELIVERY"]),
  isAvailable: z.boolean().default(true),
  isActive: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).max(100000).default(0),
  /** Ordered list of reusable add-on groups; array order defines display order. */
  addonGroupIds: z.array(z.uuid()).max(30).default([]),
};

export const createProductSchema = z
  .object({
    ...productFields,
    variants: z.array(inlineVariantSchema).max(20).default([]),
  })
  .refine((v) => v.pricingMode === "BASE_PRICE" || v.variants.length > 0, {
    path: ["variants"],
    message: "Products that require a variant need at least one variant",
  })
  .refine((v) => new Set(v.addonGroupIds).size === v.addonGroupIds.length, {
    path: ["addonGroupIds"],
    message: "Add-on groups must be unique",
  });
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z
  .object({
    name: productFields.name,
    description: productFields.description,
    imageUrl: productFields.imageUrl,
    sku: productFields.sku,
    categoryId: productFields.categoryId,
    basePrice: productFields.basePrice,
    pricingMode: z.enum(["BASE_PRICE", "VARIANT_REQUIRED"]),
    isTaxable: z.boolean(),
    availableOrderTypes: z.array(orderTypeSchema).min(1, "Select at least one order type"),
    isAvailable: z.boolean(),
    isActive: z.boolean(),
    displayOrder: z.coerce.number().int().min(0).max(100000),
    addonGroupIds: z.array(z.uuid()).max(30),
  })
  .partial()
  .refine((v) => !v.addonGroupIds || new Set(v.addonGroupIds).size === v.addonGroupIds.length, {
    path: ["addonGroupIds"],
    message: "Add-on groups must be unique",
  });
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

// ─── Query shapes ────────────────────────────────────────────────────────────

export const productListInclude = {
  category: { select: { id: true, name: true } },
  _count: { select: { variants: { where: { archivedAt: null } }, addonGroups: true } },
} satisfies Prisma.ProductInclude;

export const productDetailInclude = {
  category: { select: { id: true, name: true } },
  variants: { where: { archivedAt: null }, orderBy: [{ displayOrder: "asc" }, { name: "asc" }] },
  addonGroups: {
    orderBy: { displayOrder: "asc" },
    include: {
      addonGroup: {
        select: {
          id: true,
          name: true,
          selectionType: true,
          isRequired: true,
          isActive: true,
          archivedAt: true,
        },
      },
    },
  },
} satisfies Prisma.ProductInclude;

/** Everything the POS needs to sell: active variants and active add-on groups with their active add-ons. */
export const catalogInclude = {
  variants: {
    where: { archivedAt: null, isActive: true },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
  },
  addonGroups: {
    where: { addonGroup: { archivedAt: null, isActive: true } },
    orderBy: { displayOrder: "asc" },
    include: {
      addonGroup: {
        include: {
          items: {
            where: { addon: { archivedAt: null, isActive: true } },
            orderBy: { displayOrder: "asc" },
            include: { addon: true },
          },
        },
      },
    },
  },
} satisfies Prisma.ProductInclude;

type ProductListRow = Prisma.ProductGetPayload<{ include: typeof productListInclude }>;
type ProductDetailRow = Prisma.ProductGetPayload<{ include: typeof productDetailInclude }>;
type CatalogRow = Prisma.ProductGetPayload<{ include: typeof catalogInclude }>;

// ─── DTOs ────────────────────────────────────────────────────────────────────

export function toProductListDto(p: ProductListRow) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    imageUrl: p.imageUrl,
    sku: p.sku,
    category: p.category,
    basePrice: toMoneyString(p.basePrice),
    pricingMode: p.pricingMode,
    isTaxable: p.isTaxable,
    availableOrderTypes: p.availableOrderTypes,
    isAvailable: p.isAvailable,
    isActive: p.isActive,
    displayOrder: p.displayOrder,
    archivedAt: p.archivedAt,
    variantCount: p._count.variants,
    addonGroupCount: p._count.addonGroups,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function toProductDetailDto(p: ProductDetailRow) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    imageUrl: p.imageUrl,
    sku: p.sku,
    categoryId: p.categoryId,
    category: p.category,
    basePrice: toMoneyString(p.basePrice),
    pricingMode: p.pricingMode,
    isTaxable: p.isTaxable,
    availableOrderTypes: p.availableOrderTypes,
    isAvailable: p.isAvailable,
    isActive: p.isActive,
    displayOrder: p.displayOrder,
    archivedAt: p.archivedAt,
    variants: p.variants.map((v) => ({
      id: v.id,
      name: v.name,
      price: toMoneyString(v.price),
      isDefault: v.isDefault,
      isActive: v.isActive,
      displayOrder: v.displayOrder,
    })),
    addonGroups: p.addonGroups.map((g) => ({
      addonGroupId: g.addonGroupId,
      displayOrder: g.displayOrder,
      name: g.addonGroup.name,
      selectionType: g.addonGroup.selectionType,
      isRequired: g.addonGroup.isRequired,
      isActive: g.addonGroup.isActive && !g.addonGroup.archivedAt,
    })),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function toCatalogDto(p: CatalogRow) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    imageUrl: p.imageUrl,
    categoryId: p.categoryId,
    basePrice: toMoneyString(p.basePrice),
    pricingMode: p.pricingMode,
    isTaxable: p.isTaxable,
    isAvailable: p.isAvailable,
    availableOrderTypes: p.availableOrderTypes,
    // BASE_PRICE products are sold without a variant, so the POS never offers one.
    variants: (p.pricingMode === "VARIANT_REQUIRED" ? p.variants : []).map((v) => ({
      id: v.id,
      name: v.name,
      price: toMoneyString(v.price),
      isDefault: v.isDefault,
    })),
    addonGroups: p.addonGroups
      .map(({ addonGroup: g }) => ({
        id: g.id,
        name: g.name,
        selectionType: g.selectionType,
        isRequired: g.isRequired,
        minSelections: g.minSelections,
        maxSelections: g.maxSelections,
        addons: g.items.map((i) => ({
          id: i.addon.id,
          name: i.addon.name,
          price: toMoneyString(i.addon.price),
          isDefault: i.isDefault,
        })),
      }))
      .filter((g) => g.addons.length > 0),
  };
}
