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
import { money } from "../lib/money.js";
import { paginate } from "../lib/validation.js";
import {
  toVariantDto,
  variantInclude as variantRelations,
  type CreateVariantInput,
  type UpdateVariantInput,
  type VariantListQuery,
} from "../models/variants.model.js";

async function findVariantOrThrow(id: string) {
  const variant = await prisma.productVariant.findUnique({ where: { id }, include: variantRelations });
  if (!variant || variant.archivedAt) throw ApiError.notFound("Variant");
  return variant;
}

async function assertUniqueVariantName(productId: string, name: string, excludeId?: string) {
  const conflictingVariant = await prisma.productVariant.findFirst({
    where: {
      productId,
      archivedAt: null,
      name: { equals: name, mode: "insensitive" },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (conflictingVariant) {
    throw ApiError.conflict("This product already has a variant with that name", [
      { field: "name", message: "Variant name must be unique per product" },
    ]);
  }
}

export async function listVariants(request: Request, response: Response) {
  const variantQuery = validQuery<VariantListQuery>(request);
  const where: Prisma.ProductVariantWhereInput = {
    archivedAt: null,
    ...(variantQuery.productId ? { productId: variantQuery.productId } : {}),
    ...(variantQuery.isActive !== undefined ? { isActive: variantQuery.isActive } : {}),
    ...(variantQuery.search
      ? {
          OR: [
            { name: { contains: variantQuery.search, mode: "insensitive" } },
            { product: { name: { contains: variantQuery.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [matchingVariants, total] = await prisma.$transaction([
    prisma.productVariant.findMany({
      where,
      include: variantRelations,
      orderBy: [{ [variantQuery.sortBy]: variantQuery.sortOrder }, { name: "asc" }],
      ...paginate(variantQuery),
    }),
    prisma.productVariant.count({ where }),
  ]);
  sendPaginatedResponse(response, matchingVariants.map(toVariantDto), total, variantQuery, "Variants retrieved successfully");
}

export async function createVariant(request: Request, response: Response) {
  const input = validBody<CreateVariantInput>(request);
  const product = await prisma.product.findUnique({ where: { id: input.productId } });
  if (!product || product.archivedAt) throw ApiError.notFound("Product");
  await assertUniqueVariantName(input.productId, input.name);

  const variant = await prisma.$transaction(async (transaction) => {
    // The first variant of a product always becomes its default.
    const isFirst =
      (await transaction.productVariant.count({
        where: { productId: input.productId, archivedAt: null },
      })) === 0;
    const isDefault = input.isDefault || isFirst;
    if (isDefault) {
      await transaction.productVariant.updateMany({
        where: { productId: input.productId },
        data: { isDefault: false },
      });
    }
    const created = await transaction.productVariant.create({ data: { ...input, isDefault }, include: variantRelations });
    const metadata = { productId: input.productId, name: input.name, price: input.price };
    await audit(request, "variant.created", "ProductVariant", created.id, metadata, transaction);
    return created;
  });
  sendCreatedResponse(response, toVariantDto(variant), "Variant created");
}

export async function updateVariant(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateVariantInput>(request);
  const existing = await findVariantOrThrow(id);
  if (input.name) await assertUniqueVariantName(existing.productId, input.name, id);

  const variant = await prisma.$transaction(async (transaction) => {
    if (input.isDefault) {
      await transaction.productVariant.updateMany({
        where: { productId: existing.productId },
        data: { isDefault: false },
      });
    }
    const updated = await transaction.productVariant.update({ where: { id }, data: input, include: variantRelations });
    const priceChanged = input.price !== undefined && !money(input.price).eq(money(existing.price));
    const action = priceChanged ? "variant.price_changed" : "variant.updated";
    const metadata = {
      productId: existing.productId,
      fields: Object.keys(input),
      ...(priceChanged ? { from: existing.price.toFixed(2), to: input.price } : {}),
    };
    await audit(request, action, "ProductVariant", id, metadata, transaction);
    return updated;
  });
  sendSuccessResponse(response, toVariantDto(variant), "Variant updated");
}

/** Archives a variant. Historical order items keep their snapshot names and prices. */
export async function archiveVariant(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const existing = await findVariantOrThrow(id);
  await prisma.$transaction(async (transaction) => {
    const product = await transaction.product.findUniqueOrThrow({ where: { id: existing.productId } });
    const remainingVariantCount = await transaction.productVariant.count({
      where: { productId: existing.productId, archivedAt: null, id: { not: id } },
    });
    if (product.pricingMode === "VARIANT_REQUIRED" && remainingVariantCount === 0) {
      throw ApiError.conflict(
        "This product requires a variant. Add another variant or switch it to base price first.",
      );
    }
    await transaction.productVariant.update({
      where: { id },
      data: { archivedAt: new Date(), isActive: false, isDefault: false },
    });
    // Hand the default on to the next variant.
    if (existing.isDefault && remainingVariantCount > 0) {
      const nextDefaultVariant = await transaction.productVariant.findFirst({
        where: { productId: existing.productId, archivedAt: null },
        orderBy: { displayOrder: "asc" },
      });
      if (nextDefaultVariant) {
        await transaction.productVariant.update({ where: { id: nextDefaultVariant.id }, data: { isDefault: true } });
      }
    }
    const metadata = { productId: existing.productId, name: existing.name };
    await audit(request, "variant.archived", "ProductVariant", id, metadata, transaction);
  });
  sendSuccessResponse(response, null, "Variant archived");
}
