import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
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
import { paginate } from "../lib/validation.js";
import {
  categoryInclude as include,
  categoryNameKey,
  toCategoryDto,
  type CategoryListQuery,
  type CreateCategoryInput,
  type MoveProductsInput,
  type UpdateCategoryInput,
} from "../models/categories.model.js";

async function assertUniqueName(name: string, excludeId?: string) {
  const clash = await prisma.category.findFirst({
    where: {
      nameKey: categoryNameKey(name),
      archivedAt: null,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (clash) {
    throw ApiError.conflict("A category with this name already exists", [
      { field: "name", message: "A category with this name already exists" },
    ]);
  }
}

async function findOrThrow(id: string) {
  const category = await prisma.category.findUnique({ where: { id }, include });
  if (!category) throw ApiError.notFound("Category");
  return category;
}

export async function list(req: Request, res: Response) {
  const query = validQuery<CategoryListQuery>(req);
  const where: Prisma.CategoryWhereInput = {
    archivedAt: query.archived ? { not: null } : null,
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.search ? { name: { contains: query.search, mode: "insensitive" } } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.category.findMany({
      where,
      include,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { name: "asc" }],
      ...paginate(query),
    }),
    prisma.category.count({ where }),
  ]);
  sendPage(res, rows.map(toCategoryDto), total, query, "Categories retrieved successfully");
}

export async function options(_req: Request, res: Response) {
  const rows = await prisma.category.findMany({
    where: { archivedAt: null },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, isActive: true, imageUrl: true },
  });
  sendSuccess(res, rows, "Category options retrieved");
}

export async function get(req: Request, res: Response) {
  const category = await findOrThrow(validParams<IdParams>(req).id);
  sendSuccess(res, toCategoryDto(category), "Category retrieved");
}

export async function create(req: Request, res: Response) {
  const input = validBody<CreateCategoryInput>(req);
  await assertUniqueName(input.name);
  const category = await prisma.category.create({
    data: { ...input, nameKey: categoryNameKey(input.name) },
    include,
  });
  await audit(req, "category.created", "Category", category.id, { name: category.name });
  sendCreated(res, toCategoryDto(category), "Category created");
}

export async function update(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateCategoryInput>(req);
  const existing = await findOrThrow(id);
  if (existing.archivedAt) throw ApiError.conflict("Restore the category before editing it");
  if (input.name !== undefined) await assertUniqueName(input.name, id);
  const category = await prisma.category.update({
    where: { id },
    data: {
      ...input,
      ...(input.name !== undefined ? { nameKey: categoryNameKey(input.name) } : {}),
    },
    include,
  });
  await audit(req, "category.updated", "Category", id, { fields: Object.keys(input) });
  sendSuccess(res, toCategoryDto(category), "Category updated");
}

/** Archives a category. Refused while non-archived products still reference it. */
export async function archive(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const existing = await findOrThrow(id);
  if (existing.archivedAt) return sendSuccess(res, toCategoryDto(existing), "Category archived");
  const products = await prisma.product.count({ where: { categoryId: id, archivedAt: null } });
  if (products > 0) {
    throw ApiError.conflict(
      `This category still has ${products} product(s). Move or archive them before archiving the category.`,
    );
  }
  const category = await prisma.category.update({
    where: { id },
    data: { archivedAt: new Date(), isActive: false },
    include,
  });
  await audit(req, "category.archived", "Category", id, { name: existing.name });
  sendSuccess(res, toCategoryDto(category), "Category archived");
}

export async function restore(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const existing = await findOrThrow(id);
  if (!existing.archivedAt) return sendSuccess(res, toCategoryDto(existing), "Category restored");
  await assertUniqueName(existing.name, id);
  const category = await prisma.category.update({
    where: { id },
    data: { archivedAt: null },
    include,
  });
  await audit(req, "category.restored", "Category", id);
  sendSuccess(res, toCategoryDto(category), "Category restored");
}

export async function moveProducts(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<MoveProductsInput>(req);
  if (input.targetCategoryId === id) throw ApiError.badRequest("Target category must be different");
  await findOrThrow(id);
  const target = await prisma.category.findUnique({ where: { id: input.targetCategoryId } });
  if (!target || target.archivedAt) throw ApiError.notFound("Target category");

  const moved = await prisma.$transaction(async (tx) => {
    const result = await tx.product.updateMany({
      where: {
        categoryId: id,
        archivedAt: null,
        ...(input.productIds ? { id: { in: input.productIds } } : {}),
      },
      data: { categoryId: input.targetCategoryId },
    });
    const metadata = { targetCategoryId: input.targetCategoryId, count: result.count };
    await audit(req, "category.products_moved", "Category", id, metadata, tx);
    return result.count;
  });
  sendSuccess(res, { moved }, `${moved} product(s) moved`);
}
