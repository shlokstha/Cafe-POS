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
  catalogInclude,
  productDetailInclude,
  productListInclude,
  toCatalogDto,
  toProductDetailDto,
  toProductListDto,
  type CatalogQuery,
  type CreateProductInput,
  type ProductListQuery,
  type UpdateProductInput,
} from "../models/products.model.js";

async function findOrThrow(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, include: productDetailInclude });
  if (!product) throw ApiError.notFound("Product");
  return product;
}

const detail = async (id: string) => toProductDetailDto(await findOrThrow(id));

async function assertCategoryUsable(categoryId: string) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.archivedAt) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "categoryId", message: "Category not found" },
    ]);
  }
}

async function assertAddonGroupsExist(ids: string[]) {
  if (!ids.length) return;
  const found = await prisma.addonGroup.count({ where: { id: { in: ids }, archivedAt: null } });
  if (found !== ids.length) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "addonGroupIds", message: "One or more add-on groups were not found" },
    ]);
  }
}

/** Replaces the product's add-on groups; array order becomes display order. */
async function replaceAddonGroups(tx: Tx, productId: string, ids: string[]) {
  await tx.productAddonGroup.deleteMany({ where: { productId } });
  if (ids.length) {
    await tx.productAddonGroup.createMany({
      data: ids.map((addonGroupId, displayOrder) => ({ productId, addonGroupId, displayOrder })),
    });
  }
}

export async function list(req: Request, res: Response) {
  const query = validQuery<ProductListQuery>(req);
  const where: Prisma.ProductWhereInput = {
    archivedAt: query.archived ? { not: null } : null,
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.isAvailable !== undefined ? { isAvailable: query.isAvailable } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { sku: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: productListInclude,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { name: "asc" }],
      ...paginate(query),
    }),
    prisma.product.count({ where }),
  ]);
  sendPage(res, rows.map(toProductListDto), total, query, "Products retrieved successfully");
}

/** What the POS can sell right now (optionally for one order type). */
export async function catalog(req: Request, res: Response) {
  const { orderType } = validQuery<CatalogQuery>(req);
  const rows = await prisma.product.findMany({
    where: {
      archivedAt: null,
      isActive: true,
      category: { archivedAt: null, isActive: true },
      ...(orderType ? { availableOrderTypes: { has: orderType } } : {}),
    },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    include: catalogInclude,
  });
  sendSuccess(res, rows.map(toCatalogDto), "Catalog retrieved");
}

export async function get(req: Request, res: Response) {
  sendSuccess(res, await detail(validParams<IdParams>(req).id), "Product retrieved");
}

export async function create(req: Request, res: Response) {
  const input = validBody<CreateProductInput>(req);
  await assertCategoryUsable(input.categoryId);
  await assertAddonGroupsExist(input.addonGroupIds);
  const { addonGroupIds, variants, ...data } = input;
  const defaultIndex = Math.max(
    0,
    variants.findIndex((v) => v.isDefault),
  );

  const id = await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({ data });
    if (variants.length) {
      await tx.productVariant.createMany({
        data: variants.map((v, i) => ({
          productId: product.id,
          name: v.name,
          price: v.price,
          isDefault: i === defaultIndex,
          displayOrder: i,
        })),
      });
    }
    await replaceAddonGroups(tx, product.id, addonGroupIds);
    const metadata = { name: product.name, basePrice: input.basePrice };
    await audit(req, "product.created", "Product", product.id, metadata, tx);
    return product.id;
  });
  sendCreated(res, await detail(id), "Product created");
}

export async function update(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateProductInput>(req);
  const existing = await findOrThrow(id);
  if (existing.archivedAt) throw ApiError.conflict("Restore the product before editing it");
  if (input.categoryId) await assertCategoryUsable(input.categoryId);
  if (input.addonGroupIds) await assertAddonGroupsExist(input.addonGroupIds);
  const pricingMode = input.pricingMode ?? existing.pricingMode;
  if (pricingMode === "VARIANT_REQUIRED" && existing.variants.length === 0) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "pricingMode", message: "Add at least one variant before requiring a variant" },
    ]);
  }

  const { addonGroupIds, ...data } = input;
  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id }, data: data as Prisma.ProductUncheckedUpdateInput });
    if (addonGroupIds) await replaceAddonGroups(tx, id, addonGroupIds);
    const priceChanged =
      input.basePrice !== undefined && !money(input.basePrice).eq(money(existing.basePrice));
    const action = priceChanged ? "product.price_changed" : "product.updated";
    const metadata = {
      name: existing.name,
      fields: Object.keys(input),
      ...(priceChanged ? { from: existing.basePrice.toFixed(2), to: input.basePrice } : {}),
    };
    await audit(req, action, "Product", id, metadata, tx);
  });
  sendSuccess(res, await detail(id), "Product updated");
}

/** Archive keeps historical orders intact; products are never hard-deleted. */
export async function archive(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const existing = await findOrThrow(id);
  if (!existing.archivedAt) {
    await prisma.product.update({
      where: { id },
      data: { archivedAt: new Date(), isActive: false },
    });
    await audit(req, "product.archived", "Product", id, { name: existing.name });
  }
  sendSuccess(res, await detail(id), "Product archived");
}

export async function restore(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const existing = await findOrThrow(id);
  if (existing.archivedAt) {
    await assertCategoryUsable(existing.categoryId).catch(() => {
      throw ApiError.conflict(
        "The product's category is archived. Restore it or move the product first.",
      );
    });
    await prisma.product.update({ where: { id }, data: { archivedAt: null } });
    await audit(req, "product.restored", "Product", id);
  }
  sendSuccess(res, await detail(id), "Product restored");
}
