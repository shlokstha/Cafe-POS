import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma, type TransactionClient } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  sendCreatedResponse,
  sendPaginatedResponse,
  sendSuccessResponse,
  validBody,
  validParams,
  validQuery,
  type IdParams,
} from "../lib/http.js";
import { money } from "../lib/money.js";
import { paginate } from "../lib/validation.js";
import {
  addonGroupInclude,
  addonGroupRuleIssues,
  toAddonDto,
  toAddonGroupDto,
  type AddonGroupListQuery,
  type AddonListQuery,
  type CreateAddonGroupInput,
  type CreateAddonInput,
  type UpdateAddonGroupInput,
  type UpdateAddonInput,
} from "../models/addons.model.js";

// ─── Add-ons ─────────────────────────────────────────────────────────────────

async function findAddonOrThrow(id: string) {
  const addon = await prisma.addon.findUnique({ where: { id } });
  if (!addon) throw ApiError.notFound("Add-on");
  return addon;
}

export async function listAddons(request: Request, response: Response) {
  const addonQuery = validQuery<AddonListQuery>(request);
  const where: Prisma.AddonWhereInput = {
    archivedAt: addonQuery.archived ? { not: null } : null,
    ...(addonQuery.isActive !== undefined ? { isActive: addonQuery.isActive } : {}),
    ...(addonQuery.search ? { name: { contains: addonQuery.search, mode: "insensitive" } } : {}),
  };
  const [matchingAddons, total] = await prisma.$transaction([
    prisma.addon.findMany({
      where,
      include: { _count: { select: { groups: true } } },
      orderBy: [{ [addonQuery.sortBy]: addonQuery.sortOrder }, { name: "asc" }],
      ...paginate(addonQuery),
    }),
    prisma.addon.count({ where }),
  ]);
  sendPaginatedResponse(response, matchingAddons.map(toAddonDto), total, addonQuery, "Add-ons retrieved successfully");
}

export async function listAddonOptions(_request: Request, response: Response) {
  const addonOptions = await prisma.addon.findMany({
    where: { archivedAt: null },
    orderBy: { name: "asc" },
  });
  sendSuccessResponse(response, addonOptions.map(toAddonDto), "Add-on options retrieved");
}

export async function createAddon(request: Request, response: Response) {
  const input = validBody<CreateAddonInput>(request);
  const addon = await prisma.addon.create({ data: input });
  await audit(request, "addon.created", "Addon", addon.id, { name: addon.name, price: input.price });
  sendCreatedResponse(response, toAddonDto(addon), "Add-on created");
}

export async function updateAddon(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateAddonInput>(request);
  const existing = await findAddonOrThrow(id);
  if (existing.archivedAt) throw ApiError.conflict("Restore the add-on before editing it");
  const addon = await prisma.addon.update({ where: { id }, data: input });
  const priceChanged = input.price !== undefined && !money(input.price).eq(money(existing.price));
  await audit(request, priceChanged ? "addon.price_changed" : "addon.updated", "Addon", id, {
    name: existing.name,
    fields: Object.keys(input),
    ...(priceChanged ? { from: existing.price.toFixed(2), to: input.price } : {}),
  });
  sendSuccessResponse(response, toAddonDto(addon), "Add-on updated");
}

export async function archiveAddon(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const existing = await findAddonOrThrow(id);
  if (!existing.archivedAt) {
    await prisma.addon.update({ where: { id }, data: { archivedAt: new Date(), isActive: false } });
    await audit(request, "addon.archived", "Addon", id, { name: existing.name });
  }
  sendSuccessResponse(response, null, "Add-on archived");
}

export async function restoreAddon(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const existing = await findAddonOrThrow(id);
  const addon = await prisma.addon.update({ where: { id }, data: { archivedAt: null } });
  if (existing.archivedAt) await audit(request, "addon.restored", "Addon", id);
  sendSuccessResponse(response, toAddonDto(addon), "Add-on restored");
}

// ─── Add-on groups ───────────────────────────────────────────────────────────

async function findAddonGroupOrThrow(id: string) {
  const group = await prisma.addonGroup.findUnique({ where: { id }, include: addonGroupInclude });
  if (!group) throw ApiError.notFound("Add-on group");
  return group;
}

async function assertAddonsExist(addonIds: string[]) {
  if (!addonIds.length) return;
  const matchingAddonCount = await prisma.addon.count({ where: { id: { in: addonIds }, archivedAt: null } });
  if (matchingAddonCount !== addonIds.length) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "items", message: "One or more add-ons were not found" },
    ]);
  }
}

/** Replaces a group's add-ons; array order becomes display order. */
async function replaceAddonGroupItems(transaction: TransactionClient, addonGroupId: string, items: CreateAddonGroupInput["items"]) {
  await transaction.addonGroupItem.deleteMany({ where: { addonGroupId } });
  if (items.length) {
    await transaction.addonGroupItem.createMany({
      data: items.map((item, displayOrder) => ({
        addonGroupId,
        addonId: item.addonId,
        isDefault: item.isDefault,
        displayOrder,
      })),
    });
  }
}

export async function listAddonGroups(request: Request, response: Response) {
  const addonGroupQuery = validQuery<AddonGroupListQuery>(request);
  const where: Prisma.AddonGroupWhereInput = {
    archivedAt: addonGroupQuery.archived ? { not: null } : null,
    ...(addonGroupQuery.isActive !== undefined ? { isActive: addonGroupQuery.isActive } : {}),
    ...(addonGroupQuery.search ? { name: { contains: addonGroupQuery.search, mode: "insensitive" } } : {}),
  };
  const [matchingAddonGroups, total] = await prisma.$transaction([
    prisma.addonGroup.findMany({
      where,
      include: addonGroupInclude,
      orderBy: [{ [addonGroupQuery.sortBy]: addonGroupQuery.sortOrder }, { name: "asc" }],
      ...paginate(addonGroupQuery),
    }),
    prisma.addonGroup.count({ where }),
  ]);
  sendPaginatedResponse(response, matchingAddonGroups.map(toAddonGroupDto), total, addonGroupQuery, "Add-on groups retrieved successfully");
}

export async function listAddonGroupOptions(_request: Request, response: Response) {
  const addonGroupOptions = await prisma.addonGroup.findMany({
    where: { archivedAt: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true, selectionType: true, isRequired: true, isActive: true },
  });
  sendSuccessResponse(response, addonGroupOptions, "Add-on group options retrieved");
}

export async function getAddonGroup(request: Request, response: Response) {
  const group = await findAddonGroupOrThrow(validParams<IdParams>(request).id);
  sendSuccessResponse(response, toAddonGroupDto(group), "Add-on group retrieved");
}

export async function createAddonGroup(request: Request, response: Response) {
  const input = validBody<CreateAddonGroupInput>(request);
  await assertAddonsExist(input.items.map((addonGroupItem) => addonGroupItem.addonId));
  const { items, ...data } = input;
  const id = await prisma.$transaction(async (transaction) => {
    const group = await transaction.addonGroup.create({
      data: { ...data, maxSelections: data.selectionType === "SINGLE" ? 1 : data.maxSelections },
    });
    await replaceAddonGroupItems(transaction, group.id, items);
    await audit(request, "addon_group.created", "AddonGroup", group.id, { name: group.name }, transaction);
    return group.id;
  });
  sendCreatedResponse(response, toAddonGroupDto(await findAddonGroupOrThrow(id)), "Add-on group created");
}

export async function updateAddonGroup(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateAddonGroupInput>(request);
  const existing = await findAddonGroupOrThrow(id);
  if (existing.archivedAt) throw ApiError.conflict("Restore the add-on group before editing it");

  // Validate selection rules against the merged (resulting) state.
  const mergedSelectionRules = {
    selectionType: input.selectionType ?? existing.selectionType,
    isRequired: input.isRequired ?? existing.isRequired,
    minSelections: input.minSelections ?? existing.minSelections,
    maxSelections: input.maxSelections !== undefined ? input.maxSelections : existing.maxSelections,
    items:
      input.items ?? existing.items.map((addonGroupItem) => ({ addonId: addonGroupItem.addonId, isDefault: addonGroupItem.isDefault })),
  };
  if (mergedSelectionRules.selectionType === "SINGLE") mergedSelectionRules.maxSelections = 1;
  const issues = addonGroupRuleIssues(mergedSelectionRules);
  if (issues.length) {
    throw ApiError.unprocessable(
      "Validation failed",
      issues.map((validationIssue) => ({ field: validationIssue.path, message: validationIssue.message })),
    );
  }
  if (input.items) await assertAddonsExist(input.items.map((addonGroupItem) => addonGroupItem.addonId));

  const { items, ...data } = input;
  await prisma.$transaction(async (transaction) => {
    await transaction.addonGroup.update({
      where: { id },
      data: { ...data, maxSelections: mergedSelectionRules.maxSelections },
    });
    if (items) await replaceAddonGroupItems(transaction, id, items);
    await audit(request, "addon_group.updated", "AddonGroup", id, { fields: Object.keys(input) }, transaction);
  });
  sendSuccessResponse(response, toAddonGroupDto(await findAddonGroupOrThrow(id)), "Add-on group updated");
}

export async function archiveAddonGroup(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const existing = await findAddonGroupOrThrow(id);
  if (!existing.archivedAt) {
    await prisma.addonGroup.update({
      where: { id },
      data: { archivedAt: new Date(), isActive: false },
    });
    await audit(request, "addon_group.archived", "AddonGroup", id, { name: existing.name });
  }
  sendSuccessResponse(response, null, "Add-on group archived");
}

export async function restoreAddonGroup(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  await findAddonGroupOrThrow(id);
  await prisma.addonGroup.update({ where: { id }, data: { archivedAt: null } });
  await audit(request, "addon_group.restored", "AddonGroup", id);
  sendSuccessResponse(response, toAddonGroupDto(await findAddonGroupOrThrow(id)), "Add-on group restored");
}
