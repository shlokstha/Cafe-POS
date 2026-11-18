import type { Addon, Prisma } from "@prisma/client";
import { z } from "zod";
import { toMoneyString } from "../lib/money.js";
import {
  listQuerySchema,
  moneySchema,
  optionalText,
  queryBoolean,
  updateSchema,
} from "../lib/validation.js";

// ─── Add-ons ─────────────────────────────────────────────────────────────────

export const addonListQuerySchema = listQuerySchema(["name", "price", "createdAt"], "name").extend({
  isActive: queryBoolean.optional(),
  archived: queryBoolean.optional().default(false),
});
export type AddonListQuery = z.infer<typeof addonListQuerySchema>;

export const createAddonSchema = z.object({
  name: z.string().trim().min(1, "Add-on name is required").max(80),
  price: moneySchema,
  isActive: z.boolean().default(true),
});
export type CreateAddonInput = z.infer<typeof createAddonSchema>;

export const updateAddonSchema = updateSchema(createAddonSchema);
export type UpdateAddonInput = z.infer<typeof updateAddonSchema>;

// ─── Add-on groups ───────────────────────────────────────────────────────────

export const addonGroupListQuerySchema = listQuerySchema(
  ["name", "createdAt", "updatedAt"],
  "name",
).extend({
  isActive: queryBoolean.optional(),
  archived: queryBoolean.optional().default(false),
});
export type AddonGroupListQuery = z.infer<typeof addonGroupListQuerySchema>;

const addonGroupItemSchema = z.object({
  addonId: z.uuid(),
  isDefault: z.boolean().default(false),
});

const addonGroupBaseSchema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(80),
  description: optionalText(300),
  selectionType: z.enum(["SINGLE", "MULTIPLE"]),
  isRequired: z.boolean().default(false),
  minSelections: z.coerce.number().int().min(0).max(50).default(0),
  maxSelections: z.coerce.number().int().min(1).max(50).nullable().default(null),
  isActive: z.boolean().default(true),
  /** Ordered list of add-ons; array order defines display order. */
  items: z.array(addonGroupItemSchema).max(100).default([]),
});

type AddonGroupSelectionRules = Pick<
  z.infer<typeof addonGroupBaseSchema>,
  "selectionType" | "isRequired" | "minSelections" | "maxSelections" | "items"
>;

/** Cross-field selection rules, shared by create and (merged) update validation. */
export function addonGroupRuleIssues(selectionRules: AddonGroupSelectionRules): { path: string; message: string }[] {
  const issues: { path: string; message: string }[] = [];
  const maximumSelections = selectionRules.selectionType === "SINGLE" ? 1 : selectionRules.maxSelections;
  if (selectionRules.selectionType === "SINGLE" && selectionRules.maxSelections !== null && selectionRules.maxSelections !== 1) {
    issues.push({
      path: "maxSelections",
      message: "Single-select groups allow exactly one choice",
    });
  }
  if (selectionRules.isRequired && selectionRules.minSelections < 1) {
    issues.push({ path: "minSelections", message: "Required groups need a minimum of at least 1" });
  }
  if (!selectionRules.isRequired && selectionRules.minSelections > 0) {
    issues.push({ path: "isRequired", message: "A minimum above 0 makes the group required" });
  }
  if (maximumSelections !== null && selectionRules.minSelections > maximumSelections) {
    issues.push({ path: "minSelections", message: "Minimum cannot exceed maximum" });
  }
  if (new Set(selectionRules.items.map((addonGroupItem) => addonGroupItem.addonId)).size !== selectionRules.items.length) {
    issues.push({ path: "items", message: "Each add-on can appear only once in a group" });
  }
  const defaultSelectionCount = selectionRules.items.filter((addonGroupItem) => addonGroupItem.isDefault).length;
  if (maximumSelections !== null && defaultSelectionCount > maximumSelections) {
    issues.push({ path: "items", message: "More defaults selected than the maximum allows" });
  }
  if (selectionRules.items.length > 0 && selectionRules.minSelections > selectionRules.items.length) {
    issues.push({
      path: "minSelections",
      message: "Minimum exceeds the number of add-ons in the group",
    });
  }
  return issues;
}

export const createAddonGroupSchema = addonGroupBaseSchema.superRefine((addonGroup, validationContext) => {
  for (const issue of addonGroupRuleIssues(addonGroup)) {
    validationContext.addIssue({ code: "custom", path: [issue.path], message: issue.message });
  }
});
export type CreateAddonGroupInput = z.infer<typeof createAddonGroupSchema>;

export const updateAddonGroupSchema = updateSchema(addonGroupBaseSchema);
export type UpdateAddonGroupInput = z.infer<typeof updateAddonGroupSchema>;

// ─── DTOs ────────────────────────────────────────────────────────────────────

export function toAddonDto(addon: Addon & { _count?: { groups: number } }) {
  return {
    id: addon.id,
    name: addon.name,
    price: toMoneyString(addon.price),
    isActive: addon.isActive,
    archivedAt: addon.archivedAt,
    groupCount: addon._count?.groups ?? 0,
    createdAt: addon.createdAt,
    updatedAt: addon.updatedAt,
  };
}

export const addonGroupInclude = {
  items: { orderBy: { displayOrder: "asc" }, include: { addon: true } },
  _count: { select: { products: true } },
} satisfies Prisma.AddonGroupInclude;

export type AddonGroupRow = Prisma.AddonGroupGetPayload<{ include: typeof addonGroupInclude }>;

export function toAddonGroupDto(addonGroup: AddonGroupRow) {
  return {
    id: addonGroup.id,
    name: addonGroup.name,
    description: addonGroup.description,
    selectionType: addonGroup.selectionType,
    isRequired: addonGroup.isRequired,
    minSelections: addonGroup.minSelections,
    maxSelections: addonGroup.maxSelections,
    isActive: addonGroup.isActive,
    archivedAt: addonGroup.archivedAt,
    productCount: addonGroup._count.products,
    items: addonGroup.items.map((addonGroupItem) => ({
      addonId: addonGroupItem.addonId,
      name: addonGroupItem.addon.name,
      price: toMoneyString(addonGroupItem.addon.price),
      isDefault: addonGroupItem.isDefault,
      displayOrder: addonGroupItem.displayOrder,
      isActive: addonGroupItem.addon.isActive && !addonGroupItem.addon.archivedAt,
    })),
    createdAt: addonGroup.createdAt,
    updatedAt: addonGroup.updatedAt,
  };
}
