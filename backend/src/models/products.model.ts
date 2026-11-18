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
  .refine((productInput) => productInput.pricingMode === "BASE_PRICE" || productInput.variants.length > 0, {
    path: ["variants"],
    message: "Products that require a variant need at least one variant",
  })
  .refine((productInput) => new Set(productInput.addonGroupIds).size === productInput.addonGroupIds.length, {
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
  .refine((productChanges) => !productChanges.addonGroupIds || new Set(productChanges.addonGroupIds).size === productChanges.addonGroupIds.length, {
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

export function toProductListDto(product: ProductListRow) {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    imageUrl: product.imageUrl,
    sku: product.sku,
    category: product.category,
    basePrice: toMoneyString(product.basePrice),
    pricingMode: product.pricingMode,
    isTaxable: product.isTaxable,
    availableOrderTypes: product.availableOrderTypes,
    isAvailable: product.isAvailable,
    isActive: product.isActive,
    displayOrder: product.displayOrder,
    archivedAt: product.archivedAt,
    variantCount: product._count.variants,
    addonGroupCount: product._count.addonGroups,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function toProductDetailDto(product: ProductDetailRow) {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    imageUrl: product.imageUrl,
    sku: product.sku,
    categoryId: product.categoryId,
    category: product.category,
    basePrice: toMoneyString(product.basePrice),
    pricingMode: product.pricingMode,
    isTaxable: product.isTaxable,
    availableOrderTypes: product.availableOrderTypes,
    isAvailable: product.isAvailable,
    isActive: product.isActive,
    displayOrder: product.displayOrder,
    archivedAt: product.archivedAt,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      price: toMoneyString(variant.price),
      isDefault: variant.isDefault,
      isActive: variant.isActive,
      displayOrder: variant.displayOrder,
    })),
    addonGroups: product.addonGroups.map((productAddonGroup) => ({
      addonGroupId: productAddonGroup.addonGroupId,
      displayOrder: productAddonGroup.displayOrder,
      name: productAddonGroup.addonGroup.name,
      selectionType: productAddonGroup.addonGroup.selectionType,
      isRequired: productAddonGroup.addonGroup.isRequired,
      isActive: productAddonGroup.addonGroup.isActive && !productAddonGroup.addonGroup.archivedAt,
    })),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function toCatalogDto(product: CatalogRow) {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    imageUrl: product.imageUrl,
    categoryId: product.categoryId,
    basePrice: toMoneyString(product.basePrice),
    pricingMode: product.pricingMode,
    isTaxable: product.isTaxable,
    isAvailable: product.isAvailable,
    availableOrderTypes: product.availableOrderTypes,
    // BASE_PRICE products are sold without a variant, so the POS never offers one.
    variants: (product.pricingMode === "VARIANT_REQUIRED" ? product.variants : []).map((variant) => ({
      id: variant.id,
      name: variant.name,
      price: toMoneyString(variant.price),
      isDefault: variant.isDefault,
    })),
    addonGroups: product.addonGroups
      .map(({ addonGroup }) => ({
        id: addonGroup.id,
        name: addonGroup.name,
        selectionType: addonGroup.selectionType,
        isRequired: addonGroup.isRequired,
        minSelections: addonGroup.minSelections,
        maxSelections: addonGroup.maxSelections,
        addons: addonGroup.items.map((addonGroupItem) => ({
          id: addonGroupItem.addon.id,
          name: addonGroupItem.addon.name,
          price: toMoneyString(addonGroupItem.addon.price),
          isDefault: addonGroupItem.isDefault,
        })),
      }))
      .filter((addonGroup) => addonGroup.addons.length > 0),
  };
}
