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
import { money } from "../lib/money.js";
import { paginate } from "../lib/validation.js";
import {
  toVariantDto,
  variantInclude as include,
  type CreateVariantInput,
  type UpdateVariantInput,
  type VariantListQuery,
} from "../models/variants.model.js";

async function findOrThrow(id: string) {
  const variant = await prisma.productVariant.findUnique({ where: { id }, include });
  if (!variant || variant.archivedAt) throw ApiError.notFound("Variant");
  return variant;
}

async function assertUniqueName(productId: string, name: string, excludeId?: string) {
  const clash = await prisma.productVariant.findFirst({
    where: {
      productId,
      archivedAt: null,
      name: { equals: name, mode: "insensitive" },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (clash) {
    throw ApiError.conflict("This product already has a variant with that name", [
      { field: "name", message: "Variant name must be unique per product" },
    ]);
  }
}

export async function list(req: Request, res: Response) {
  const query = validQuery<VariantListQuery>(req);
  const where: Prisma.ProductVariantWhereInput = {
    archivedAt: null,
    ...(query.productId ? { productId: query.productId } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { product: { name: { contains: query.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.productVariant.findMany({
      where,
      include,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { name: "asc" }],
      ...paginate(query),
    }),
    prisma.productVariant.count({ where }),
  ]);
  sendPage(res, rows.map(toVariantDto), total, query, "Variants retrieved successfully");
}

export async function create(req: Request, res: Response) {
  const input = validBody<CreateVariantInput>(req);
  const product = await prisma.product.findUnique({ where: { id: input.productId } });
  if (!product || product.archivedAt) throw ApiError.notFound("Product");
  await assertUniqueName(input.productId, input.name);

  const variant = await prisma.$transaction(async (tx) => {
    // The first variant of a product always becomes its default.
    const isFirst =
      (await tx.productVariant.count({
        where: { productId: input.productId, archivedAt: null },
      })) === 0;
    const isDefault = input.isDefault || isFirst;
    if (isDefault) {
      await tx.productVariant.updateMany({
        where: { productId: input.productId },
        data: { isDefault: false },
      });
    }
    const created = await tx.productVariant.create({ data: { ...input, isDefault }, include });
    const metadata = { productId: input.productId, name: input.name, price: input.price };
    await audit(req, "variant.created", "ProductVariant", created.id, metadata, tx);
    return created;
  });
  sendCreated(res, toVariantDto(variant), "Variant created");
}

export async function update(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateVariantInput>(req);
  const existing = await findOrThrow(id);
  if (input.name) await assertUniqueName(existing.productId, input.name, id);

  const variant = await prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.productVariant.updateMany({
        where: { productId: existing.productId },
        data: { isDefault: false },
      });
    }
    const updated = await tx.productVariant.update({ where: { id }, data: input, include });
    const priceChanged = input.price !== undefined && !money(input.price).eq(money(existing.price));
    const action = priceChanged ? "variant.price_changed" : "variant.updated";
    const metadata = {
      productId: existing.productId,
      fields: Object.keys(input),
      ...(priceChanged ? { from: existing.price.toFixed(2), to: input.price } : {}),
    };
    await audit(req, action, "ProductVariant", id, metadata, tx);
    return updated;
  });
  sendSuccess(res, toVariantDto(variant), "Variant updated");
}

/** Archives a variant. Historical order items keep their snapshot names and prices. */
export async function archive(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const existing = await findOrThrow(id);
  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUniqueOrThrow({ where: { id: existing.productId } });
    const remaining = await tx.productVariant.count({
      where: { productId: existing.productId, archivedAt: null, id: { not: id } },
    });
    if (product.pricingMode === "VARIANT_REQUIRED" && remaining === 0) {
      throw ApiError.conflict(
        "This product requires a variant. Add another variant or switch it to base price first.",
      );
    }
    await tx.productVariant.update({
      where: { id },
      data: { archivedAt: new Date(), isActive: false, isDefault: false },
    });
    // Hand the default on to the next variant.
    if (existing.isDefault && remaining > 0) {
      const next = await tx.productVariant.findFirst({
        where: { productId: existing.productId, archivedAt: null },
        orderBy: { displayOrder: "asc" },
      });
      if (next) {
        await tx.productVariant.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    }
    const metadata = { productId: existing.productId, name: existing.name };
    await audit(req, "variant.archived", "ProductVariant", id, metadata, tx);
  });
  sendSuccess(res, null, "Variant archived");
}
