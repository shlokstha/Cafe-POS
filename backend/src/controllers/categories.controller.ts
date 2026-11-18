import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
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
import { paginate } from "../lib/validation.js";
import {
  categoryInclude as categoryRelations,
  categoryNameKey,
  toCategoryDto,
  type CategoryListQuery,
  type CreateCategoryInput,
  type MoveProductsInput,
  type UpdateCategoryInput,
} from "../models/categories.model.js";

async function assertUniqueCategoryName(name: string, excludeId?: string) {
  const conflictingCategory = await prisma.category.findFirst({
    where: {
      nameKey: categoryNameKey(name),
      archivedAt: null,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (conflictingCategory) {
    throw ApiError.conflict("A category with this name already exists", [
      { field: "name", message: "A category with this name already exists" },
    ]);
  }
}

async function findCategoryOrThrow(id: string) {
  const category = await prisma.category.findUnique({ where: { id }, include: categoryRelations });
  if (!category) throw ApiError.notFound("Category");
  return category;
}

export async function listCategories(request: Request, response: Response) {
  const categoryQuery = validQuery<CategoryListQuery>(request);
  const where: Prisma.CategoryWhereInput = {
    archivedAt: categoryQuery.archived ? { not: null } : null,
    ...(categoryQuery.isActive !== undefined ? { isActive: categoryQuery.isActive } : {}),
    ...(categoryQuery.search ? { name: { contains: categoryQuery.search, mode: "insensitive" } } : {}),
  };
  const [matchingCategories, total] = await prisma.$transaction([
    prisma.category.findMany({
      where,
      include: categoryRelations,
      orderBy: [{ [categoryQuery.sortBy]: categoryQuery.sortOrder }, { name: "asc" }],
      ...paginate(categoryQuery),
    }),
    prisma.category.count({ where }),
  ]);
  sendPaginatedResponse(response, matchingCategories.map(toCategoryDto), total, categoryQuery, "Categories retrieved successfully");
}

export async function listCategoryOptions(_request: Request, response: Response) {
  const matchingCategories = await prisma.category.findMany({
    where: { archivedAt: null },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, isActive: true, imageUrl: true },
  });
  sendSuccessResponse(response, matchingCategories, "Category options retrieved");
}

export async function getCategory(request: Request, response: Response) {
  const category = await findCategoryOrThrow(validParams<IdParams>(request).id);
  sendSuccessResponse(response, toCategoryDto(category), "Category retrieved");
}

export async function createCategory(request: Request, response: Response) {
  const input = validBody<CreateCategoryInput>(request);
  await assertUniqueCategoryName(input.name);
  const category = await prisma.category.create({
    data: { ...input, nameKey: categoryNameKey(input.name) },
    include: categoryRelations,
  });
  await audit(request, "category.created", "Category", category.id, { name: category.name });
  sendCreatedResponse(response, toCategoryDto(category), "Category created");
}

export async function updateCategory(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateCategoryInput>(request);
  const existing = await findCategoryOrThrow(id);
  if (existing.archivedAt) throw ApiError.conflict("Restore the category before editing it");
  if (input.name !== undefined) await assertUniqueCategoryName(input.name, id);
  const category = await prisma.category.update({
    where: { id },
    data: {
      ...input,
      ...(input.name !== undefined ? { nameKey: categoryNameKey(input.name) } : {}),
    },
    include: categoryRelations,
  });
  await audit(request, "category.updated", "Category", id, { fields: Object.keys(input) });
  sendSuccessResponse(response, toCategoryDto(category), "Category updated");
}

/** Archives a category. Refused while non-archived products still reference it. */
export async function archiveCategory(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const existing = await findCategoryOrThrow(id);
  if (existing.archivedAt) return sendSuccessResponse(response, toCategoryDto(existing), "Category archived");
  const activeProductCount = await prisma.product.count({ where: { categoryId: id, archivedAt: null } });
  if (activeProductCount > 0) {
    throw ApiError.conflict(
      `This category still has ${activeProductCount} product(s). Move or archive them before archiving the category.`,
    );
  }
  const category = await prisma.category.update({
    where: { id },
    data: { archivedAt: new Date(), isActive: false },
    include: categoryRelations,
  });
  await audit(request, "category.archived", "Category", id, { name: existing.name });
  sendSuccessResponse(response, toCategoryDto(category), "Category archived");
}

export async function restoreCategory(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const existing = await findCategoryOrThrow(id);
  if (!existing.archivedAt) return sendSuccessResponse(response, toCategoryDto(existing), "Category restored");
  await assertUniqueCategoryName(existing.name, id);
  const category = await prisma.category.update({
    where: { id },
    data: { archivedAt: null },
    include: categoryRelations,
  });
  await audit(request, "category.restored", "Category", id);
  sendSuccessResponse(response, toCategoryDto(category), "Category restored");
}

export async function moveProducts(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<MoveProductsInput>(request);
  if (input.targetCategoryId === id) throw ApiError.badRequest("Target category must be different");
  await findCategoryOrThrow(id);
  const targetCategory = await prisma.category.findUnique({ where: { id: input.targetCategoryId } });
  if (!targetCategory || targetCategory.archivedAt) throw ApiError.notFound("Target category");

  const movedProductCount = await prisma.$transaction(async (transaction) => {
    const result = await transaction.product.updateMany({
      where: {
        categoryId: id,
        archivedAt: null,
        ...(input.productIds ? { id: { in: input.productIds } } : {}),
      },
      data: { categoryId: input.targetCategoryId },
    });
    const metadata = { targetCategoryId: input.targetCategoryId, count: result.count };
    await audit(request, "category.products_moved", "Category", id, metadata, transaction);
    return result.count;
  });
  sendSuccessResponse(response, { moved: movedProductCount }, `${movedProductCount} product(s) moved`);
}
