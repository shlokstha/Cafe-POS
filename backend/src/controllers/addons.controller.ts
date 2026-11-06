import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma, type Tx } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  sendCreated,
  sendPage,
  sendSuccess,
  validBody,
  validParams,
  validQuery,
  type IdParams,
} from "../lib/http.js";
import { money } from "../lib/money.js";
import { paginate } from "../lib/validation.js";
import {
  addonGroupInclude,
  groupRuleIssues,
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

export async function listAddons(req: Request, res: Response) {
  const query = validQuery<AddonListQuery>(req);
  const where: Prisma.AddonWhereInput = {
    archivedAt: query.archived ? { not: null } : null,
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.search ? { name: { contains: query.search, mode: "insensitive" } } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.addon.findMany({
      where,
      include: { _count: { select: { groups: true } } },
      orderBy: [{ [query.sortBy]: query.sortOrder }, { name: "asc" }],
      ...paginate(query),
    }),
    prisma.addon.count({ where }),
  ]);
  sendPage(res, rows.map(toAddonDto), total, query, "Add-ons retrieved successfully");
}

export async function addonOptions(_req: Request, res: Response) {
  const rows = await prisma.addon.findMany({
    where: { archivedAt: null },
    orderBy: { name: "asc" },
  });
  sendSuccess(res, rows.map(toAddonDto), "Add-on options retrieved");
}

export async function createAddon(req: Request, res: Response) {
  const input = validBody<CreateAddonInput>(req);
  const addon = await prisma.addon.create({ data: input });
  await audit(req, "addon.created", "Addon", addon.id, { name: addon.name, price: input.price });
  sendCreated(res, toAddonDto(addon), "Add-on created");
}

export async function updateAddon(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateAddonInput>(req);
  const existing = await findAddonOrThrow(id);
  if (existing.archivedAt) throw ApiError.conflict("Restore the add-on before editing it");
  const addon = await prisma.addon.update({ where: { id }, data: input });
  const priceChanged = input.price !== undefined && !money(input.price).eq(money(existing.price));
  await audit(req, priceChanged ? "addon.price_changed" : "addon.updated", "Addon", id, {
    name: existing.name,
    fields: Object.keys(input),
    ...(priceChanged ? { from: existing.price.toFixed(2), to: input.price } : {}),
  });
  sendSuccess(res, toAddonDto(addon), "Add-on updated");
}

export async function archiveAddon(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const existing = await findAddonOrThrow(id);
  if (!existing.archivedAt) {
    await prisma.addon.update({ where: { id }, data: { archivedAt: new Date(), isActive: false } });
    await audit(req, "addon.archived", "Addon", id, { name: existing.name });
  }
  sendSuccess(res, null, "Add-on archived");
}

export async function restoreAddon(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const existing = await findAddonOrThrow(id);
  const addon = await prisma.addon.update({ where: { id }, data: { archivedAt: null } });
  if (existing.archivedAt) await audit(req, "addon.restored", "Addon", id);
  sendSuccess(res, toAddonDto(addon), "Add-on restored");
}

// ─── Add-on groups ───────────────────────────────────────────────────────────

async function findGroupOrThrow(id: string) {
  const group = await prisma.addonGroup.findUnique({ where: { id }, include: addonGroupInclude });
  if (!group) throw ApiError.notFound("Add-on group");
  return group;
}

async function assertAddonsExist(ids: string[]) {
  if (!ids.length) return;
  const count = await prisma.addon.count({ where: { id: { in: ids }, archivedAt: null } });
  if (count !== ids.length) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "items", message: "One or more add-ons were not found" },
    ]);
  }
}

/** Replaces a group's add-ons; array order becomes display order. */
async function replaceItems(tx: Tx, groupId: string, items: CreateAddonGroupInput["items"]) {
  await tx.addonGroupItem.deleteMany({ where: { addonGroupId: groupId } });
  if (items.length) {
    await tx.addonGroupItem.createMany({
      data: items.map((item, displayOrder) => ({
        addonGroupId: groupId,
        addonId: item.addonId,
        isDefault: item.isDefault,
        displayOrder,
      })),
    });
  }
}

export async function listGroups(req: Request, res: Response) {
  const query = validQuery<AddonGroupListQuery>(req);
  const where: Prisma.AddonGroupWhereInput = {
    archivedAt: query.archived ? { not: null } : null,
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.search ? { name: { contains: query.search, mode: "insensitive" } } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.addonGroup.findMany({
      where,
      include: addonGroupInclude,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { name: "asc" }],
      ...paginate(query),
    }),
    prisma.addonGroup.count({ where }),
  ]);
  sendPage(res, rows.map(toAddonGroupDto), total, query, "Add-on groups retrieved successfully");
}

export async function groupOptions(_req: Request, res: Response) {
  const rows = await prisma.addonGroup.findMany({
    where: { archivedAt: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true, selectionType: true, isRequired: true, isActive: true },
  });
  sendSuccess(res, rows, "Add-on group options retrieved");
}

export async function getGroup(req: Request, res: Response) {
  const group = await findGroupOrThrow(validParams<IdParams>(req).id);
  sendSuccess(res, toAddonGroupDto(group), "Add-on group retrieved");
}

export async function createGroup(req: Request, res: Response) {
  const input = validBody<CreateAddonGroupInput>(req);
  await assertAddonsExist(input.items.map((i) => i.addonId));
  const { items, ...data } = input;
  const id = await prisma.$transaction(async (tx) => {
    const group = await tx.addonGroup.create({
      data: { ...data, maxSelections: data.selectionType === "SINGLE" ? 1 : data.maxSelections },
    });
    await replaceItems(tx, group.id, items);
    await audit(req, "addon_group.created", "AddonGroup", group.id, { name: group.name }, tx);
    return group.id;
  });
  sendCreated(res, toAddonGroupDto(await findGroupOrThrow(id)), "Add-on group created");
}

export async function updateGroup(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateAddonGroupInput>(req);
  const existing = await findGroupOrThrow(id);
  if (existing.archivedAt) throw ApiError.conflict("Restore the add-on group before editing it");

  // Validate selection rules against the merged (resulting) state.
  const merged = {
    selectionType: input.selectionType ?? existing.selectionType,
    isRequired: input.isRequired ?? existing.isRequired,
    minSelections: input.minSelections ?? existing.minSelections,
    maxSelections: input.maxSelections !== undefined ? input.maxSelections : existing.maxSelections,
    items:
      input.items ?? existing.items.map((i) => ({ addonId: i.addonId, isDefault: i.isDefault })),
  };
  if (merged.selectionType === "SINGLE") merged.maxSelections = 1;
  const issues = groupRuleIssues(merged);
  if (issues.length) {
    throw ApiError.unprocessable(
      "Validation failed",
      issues.map((i) => ({ field: i.path, message: i.message })),
    );
  }
  if (input.items) await assertAddonsExist(input.items.map((i) => i.addonId));

  const { items, ...data } = input;
  await prisma.$transaction(async (tx) => {
    await tx.addonGroup.update({
      where: { id },
      data: { ...data, maxSelections: merged.maxSelections },
    });
    if (items) await replaceItems(tx, id, items);
    await audit(req, "addon_group.updated", "AddonGroup", id, { fields: Object.keys(input) }, tx);
  });
  sendSuccess(res, toAddonGroupDto(await findGroupOrThrow(id)), "Add-on group updated");
}

export async function archiveGroup(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const existing = await findGroupOrThrow(id);
  if (!existing.archivedAt) {
    await prisma.addonGroup.update({
      where: { id },
      data: { archivedAt: new Date(), isActive: false },
    });
    await audit(req, "addon_group.archived", "AddonGroup", id, { name: existing.name });
  }
  sendSuccess(res, null, "Add-on group archived");
}

export async function restoreGroup(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  await findGroupOrThrow(id);
  await prisma.addonGroup.update({ where: { id }, data: { archivedAt: null } });
  await audit(req, "addon_group.restored", "AddonGroup", id);
  sendSuccess(res, toAddonGroupDto(await findGroupOrThrow(id)), "Add-on group restored");
}
