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

const groupItemSchema = z.object({
  addonId: z.uuid(),
  isDefault: z.boolean().default(false),
});

const groupBase = z.object({
  name: z.string().trim().min(1, "Group name is required").max(80),
  description: optionalText(300),
  selectionType: z.enum(["SINGLE", "MULTIPLE"]),
  isRequired: z.boolean().default(false),
  minSelections: z.coerce.number().int().min(0).max(50).default(0),
  maxSelections: z.coerce.number().int().min(1).max(50).nullable().default(null),
  isActive: z.boolean().default(true),
  /** Ordered list of add-ons; array order defines display order. */
  items: z.array(groupItemSchema).max(100).default([]),
});

type GroupRules = Pick<
  z.infer<typeof groupBase>,
  "selectionType" | "isRequired" | "minSelections" | "maxSelections" | "items"
>;

/** Cross-field selection rules, shared by create and (merged) update validation. */
export function groupRuleIssues(g: GroupRules): { path: string; message: string }[] {
  const issues: { path: string; message: string }[] = [];
  const max = g.selectionType === "SINGLE" ? 1 : g.maxSelections;
  if (g.selectionType === "SINGLE" && g.maxSelections !== null && g.maxSelections !== 1) {
    issues.push({
      path: "maxSelections",
      message: "Single-select groups allow exactly one choice",
    });
  }
  if (g.isRequired && g.minSelections < 1) {
    issues.push({ path: "minSelections", message: "Required groups need a minimum of at least 1" });
  }
  if (!g.isRequired && g.minSelections > 0) {
    issues.push({ path: "isRequired", message: "A minimum above 0 makes the group required" });
  }
  if (max !== null && g.minSelections > max) {
    issues.push({ path: "minSelections", message: "Minimum cannot exceed maximum" });
  }
  if (new Set(g.items.map((i) => i.addonId)).size !== g.items.length) {
    issues.push({ path: "items", message: "Each add-on can appear only once in a group" });
  }
  const defaults = g.items.filter((i) => i.isDefault).length;
  if (max !== null && defaults > max) {
    issues.push({ path: "items", message: "More defaults selected than the maximum allows" });
  }
  if (g.items.length > 0 && g.minSelections > g.items.length) {
    issues.push({
      path: "minSelections",
      message: "Minimum exceeds the number of add-ons in the group",
    });
  }
  return issues;
}

export const createAddonGroupSchema = groupBase.superRefine((g, ctx) => {
  for (const issue of groupRuleIssues(g)) {
    ctx.addIssue({ code: "custom", path: [issue.path], message: issue.message });
  }
});
export type CreateAddonGroupInput = z.infer<typeof createAddonGroupSchema>;

export const updateAddonGroupSchema = updateSchema(groupBase);
export type UpdateAddonGroupInput = z.infer<typeof updateAddonGroupSchema>;

// ─── DTOs ────────────────────────────────────────────────────────────────────

export function toAddonDto(a: Addon & { _count?: { groups: number } }) {
  return {
    id: a.id,
    name: a.name,
    price: toMoneyString(a.price),
    isActive: a.isActive,
    archivedAt: a.archivedAt,
    groupCount: a._count?.groups ?? 0,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}

export const addonGroupInclude = {
  items: { orderBy: { displayOrder: "asc" }, include: { addon: true } },
  _count: { select: { products: true } },
} satisfies Prisma.AddonGroupInclude;

export type AddonGroupRow = Prisma.AddonGroupGetPayload<{ include: typeof addonGroupInclude }>;

export function toAddonGroupDto(g: AddonGroupRow) {
  return {
    id: g.id,
    name: g.name,
    description: g.description,
    selectionType: g.selectionType,
    isRequired: g.isRequired,
    minSelections: g.minSelections,
    maxSelections: g.maxSelections,
    isActive: g.isActive,
    archivedAt: g.archivedAt,
    productCount: g._count.products,
    items: g.items.map((i) => ({
      addonId: i.addonId,
      name: i.addon.name,
      price: toMoneyString(i.addon.price),
      isDefault: i.isDefault,
      displayOrder: i.displayOrder,
      isActive: i.addon.isActive && !i.addon.archivedAt,
    })),
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  };
}
