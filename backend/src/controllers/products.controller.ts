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

async function findProductOrThrow(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, include: productDetailInclude });
  if (!product) throw ApiError.notFound("Product");
  return product;
}

const loadProductDetailDto = async (id: string) => toProductDetailDto(await findProductOrThrow(id));

async function assertCategoryUsable(categoryId: string) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.archivedAt) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "categoryId", message: "Category not found" },
    ]);
  }
}

async function assertAddonGroupsExist(addonGroupIds: string[]) {
  if (!addonGroupIds.length) return;
  const matchingAddonGroupCount = await prisma.addonGroup.count({ where: { id: { in: addonGroupIds }, archivedAt: null } });
  if (matchingAddonGroupCount !== addonGroupIds.length) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "addonGroupIds", message: "One or more add-on groups were not found" },
    ]);
  }
}

/** Replaces the product's add-on groups; array order becomes display order. */
async function replaceAddonGroups(transaction: TransactionClient, productId: string, addonGroupIds: string[]) {
  await transaction.productAddonGroup.deleteMany({ where: { productId } });
  if (addonGroupIds.length) {
    await transaction.productAddonGroup.createMany({
      data: addonGroupIds.map((addonGroupId, displayOrder) => ({ productId, addonGroupId, displayOrder })),
    });
  }
}

export async function listProducts(request: Request, response: Response) {
  const productQuery = validQuery<ProductListQuery>(request);
  const where: Prisma.ProductWhereInput = {
    archivedAt: productQuery.archived ? { not: null } : null,
    ...(productQuery.categoryId ? { categoryId: productQuery.categoryId } : {}),
    ...(productQuery.isActive !== undefined ? { isActive: productQuery.isActive } : {}),
    ...(productQuery.isAvailable !== undefined ? { isAvailable: productQuery.isAvailable } : {}),
    ...(productQuery.search
      ? {
          OR: [
            { name: { contains: productQuery.search, mode: "insensitive" } },
            { sku: { contains: productQuery.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [matchingProducts, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: productListInclude,
      orderBy: [{ [productQuery.sortBy]: productQuery.sortOrder }, { name: "asc" }],
      ...paginate(productQuery),
    }),
    prisma.product.count({ where }),
  ]);
  sendPaginatedResponse(response, matchingProducts.map(toProductListDto), total, productQuery, "Products retrieved successfully");
}

/** What the POS can sell right now (optionally for one order type). */
export async function getProductCatalog(request: Request, response: Response) {
  const { orderType } = validQuery<CatalogQuery>(request);
  const catalogProducts = await prisma.product.findMany({
    where: {
      archivedAt: null,
      isActive: true,
      category: { archivedAt: null, isActive: true },
      ...(orderType ? { availableOrderTypes: { has: orderType } } : {}),
    },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    include: catalogInclude,
  });
  sendSuccessResponse(response, catalogProducts.map(toCatalogDto), "Catalog retrieved");
}

export async function getProduct(request: Request, response: Response) {
  sendSuccessResponse(response, await loadProductDetailDto(validParams<IdParams>(request).id), "Product retrieved");
}

export async function createProduct(request: Request, response: Response) {
  const input = validBody<CreateProductInput>(request);
  await assertCategoryUsable(input.categoryId);
  await assertAddonGroupsExist(input.addonGroupIds);
  const { addonGroupIds, variants, ...data } = input;
  const defaultVariantIndex = Math.max(
    0,
    variants.findIndex((variant) => variant.isDefault),
  );

  const id = await prisma.$transaction(async (transaction) => {
    const product = await transaction.product.create({ data });
    if (variants.length) {
      await transaction.productVariant.createMany({
        data: variants.map((variant, variantIndex) => ({
          productId: product.id,
          name: variant.name,
          price: variant.price,
          isDefault: variantIndex === defaultVariantIndex,
          displayOrder: variantIndex,
        })),
      });
    }
    await replaceAddonGroups(transaction, product.id, addonGroupIds);
    const metadata = { name: product.name, basePrice: input.basePrice };
    await audit(request, "product.created", "Product", product.id, metadata, transaction);
    return product.id;
  });
  sendCreatedResponse(response, await loadProductDetailDto(id), "Product created");
}

export async function updateProduct(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateProductInput>(request);
  const existing = await findProductOrThrow(id);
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
  await prisma.$transaction(async (transaction) => {
    await transaction.product.update({ where: { id }, data: data as Prisma.ProductUncheckedUpdateInput });
    if (addonGroupIds) await replaceAddonGroups(transaction, id, addonGroupIds);
    const priceChanged =
      input.basePrice !== undefined && !money(input.basePrice).eq(money(existing.basePrice));
    const action = priceChanged ? "product.price_changed" : "product.updated";
    const metadata = {
      name: existing.name,
      fields: Object.keys(input),
      ...(priceChanged ? { from: existing.basePrice.toFixed(2), to: input.basePrice } : {}),
    };
    await audit(request, action, "Product", id, metadata, transaction);
  });
  sendSuccessResponse(response, await loadProductDetailDto(id), "Product updated");
}

/** Archive keeps historical orders intact; products are never hard-deleted. */
export async function archiveProduct(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const existing = await findProductOrThrow(id);
  if (!existing.archivedAt) {
    await prisma.product.update({
      where: { id },
      data: { archivedAt: new Date(), isActive: false },
    });
    await audit(request, "product.archived", "Product", id, { name: existing.name });
  }
  sendSuccessResponse(response, await loadProductDetailDto(id), "Product archived");
}

export async function restoreProduct(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const existing = await findProductOrThrow(id);
  if (existing.archivedAt) {
    await assertCategoryUsable(existing.categoryId).catch(() => {
      throw ApiError.conflict(
        "The product's category is archived. Restore it or move the product first.",
      );
    });
    await prisma.product.update({ where: { id }, data: { archivedAt: null } });
    await audit(request, "product.restored", "Product", id);
  }
  sendSuccessResponse(response, await loadProductDetailDto(id), "Product restored");
}
