import type { DiscountType, OrderStatus, OrderType, PaymentStatus, Prisma } from "@prisma/client";
import type { TransactionClient } from "../db.js";
import { ApiError, type FieldError } from "./http.js";
import { Decimal, money, roundMoneyToTwoDecimals, type MoneyInput } from "./money.js";

/*
 * Order money rules shared by the order and payment controllers:
 * totals calculation, derived payment status, and server-side item pricing.
 */

// ─── Totals ──────────────────────────────────────────────────────────────────

export interface OrderTotalLine {
  lineTotal: MoneyInput;
  isTaxable: boolean;
}

export interface OrderTotalsInput {
  lines: OrderTotalLine[];
  discount: { type: DiscountType; value: MoneyInput } | null;
  /** Percentage (0–100). Pass 0 when service charge does not apply to the order type. */
  serviceChargeRate: MoneyInput;
  /** Percentage (0–100). Pass 0 when tax is disabled. */
  taxRate: MoneyInput;
  taxOnServiceCharge: boolean;
  deliveryFee: MoneyInput;
}

export interface OrderTotalsResult {
  subtotal: Decimal;
  discountAmount: Decimal;
  serviceChargeAmount: Decimal;
  taxAmount: Decimal;
  deliveryFee: Decimal;
  total: Decimal;
}

const HUNDRED = new Decimal(100);

/**
 * Authoritative order totals. Pure and deterministic — the only place totals are computed.
 *
 *   subtotal        = Σ line totals (unit price incl. add-ons × qty)
 *   discount        = % of subtotal, or a fixed amount capped at subtotal
 *   net             = subtotal − discount
 *   service charge  = net × service rate
 *   tax base        = taxable share of net (discount pro-rated across lines)
 *                     + service charge (when taxOnServiceCharge)
 *   tax             = tax base × tax rate            (prices are tax-exclusive)
 *   total           = net + service charge + tax + delivery fee (delivery fee is not taxed)
 *
 * Each component is rounded half-up to 2 dp before being summed, so the printed
 * components always add up to the printed total.
 */
export function calculateOrderTotals(input: OrderTotalsInput): OrderTotalsResult {
  const subtotal = roundMoneyToTwoDecimals(
    input.lines.reduce((sum, line) => sum.plus(money(line.lineTotal)), new Decimal(0)),
  );
  const taxableSubtotal = input.lines
    .filter((line) => line.isTaxable)
    .reduce((sum, line) => sum.plus(money(line.lineTotal)), new Decimal(0));

  let discountAmount = new Decimal(0);
  if (input.discount && subtotal.gt(0)) {
    const discountValue = money(input.discount.value);
    discountAmount =
      input.discount.type === "PERCENTAGE"
        ? roundMoneyToTwoDecimals(subtotal.times(Decimal.min(discountValue, HUNDRED)).div(HUNDRED))
        : roundMoneyToTwoDecimals(Decimal.min(discountValue, subtotal));
  }

  const discountedSubtotal = subtotal.minus(discountAmount);
  const serviceChargeAmount = roundMoneyToTwoDecimals(discountedSubtotal.times(money(input.serviceChargeRate)).div(HUNDRED));

  const discountRatio = subtotal.gt(0) ? discountedSubtotal.div(subtotal) : new Decimal(0);
  const taxableNet = taxableSubtotal.times(discountRatio);
  const taxBase = taxableNet.plus(input.taxOnServiceCharge ? serviceChargeAmount : 0);
  const taxAmount = roundMoneyToTwoDecimals(taxBase.times(money(input.taxRate)).div(HUNDRED));

  const deliveryFee = roundMoneyToTwoDecimals(money(input.deliveryFee));
  const total = discountedSubtotal.plus(serviceChargeAmount).plus(taxAmount).plus(deliveryFee);

  return {
    subtotal,
    discountAmount,
    serviceChargeAmount,
    taxAmount,
    deliveryFee,
    total: roundMoneyToTwoDecimals(total),
  };
}

/** Equivalent percentage of a discount relative to the subtotal (for permission checks). */
export function discountPercentOf(subtotal: MoneyInput, discountAmount: MoneyInput): Decimal {
  const subtotalAmount = money(subtotal);
  if (subtotalAmount.lte(0)) return new Decimal(0);
  return money(discountAmount).times(HUNDRED).div(subtotalAmount);
}

// ─── Status ──────────────────────────────────────────────────────────────────

/**
 * Payment status is derived from money, never set directly:
 *   no refunds:  paid = 0 → UNPAID · 0 < paid < total → PARTIALLY_PAID · paid ≥ total → PAID
 *   with refunds: net paid = 0 → REFUNDED · otherwise → PARTIALLY_REFUNDED
 */
export function derivePaymentStatus(
  total: MoneyInput,
  paid: MoneyInput,
  refunded: MoneyInput,
): PaymentStatus {
  const paidAmount = money(paid);
  const refundedAmount = money(refunded);
  if (refundedAmount.gt(0)) return paidAmount.minus(refundedAmount).lte(0) ? "REFUNDED" : "PARTIALLY_REFUNDED";
  if (paidAmount.lte(0)) return "UNPAID";
  return paidAmount.gte(money(total)) ? "PAID" : "PARTIALLY_PAID";
}

export function netPaid(order: { amountPaid: MoneyInput; amountRefunded: MoneyInput }) {
  return money(order.amountPaid).minus(money(order.amountRefunded));
}

export const ACTIVE_STATUSES: OrderStatus[] = ["OPEN", "HELD"];

export async function recordStatusChange(
  transaction: TransactionClient,
  orderId: string,
  previousStatus: OrderStatus | null,
  nextStatus: OrderStatus,
  changedById: string,
  note?: string | null,
) {
  await transaction.orderStatusHistory.create({
    data: { orderId, fromStatus: previousStatus, toStatus: nextStatus, changedById, note: note ?? null },
  });
}

// ─── Item pricing ────────────────────────────────────────────────────────────

/** A requested line: ids, quantity and notes only — never prices. */
export interface OrderItemInput {
  productId: string;
  variantId?: string | null;
  quantity: number;
  notes?: string | null;
  addons: { addonGroupId: string; addonId: string }[];
}

/** A fully validated, priced line ready to be persisted. */
export interface PricedItem {
  productId: string;
  variantId: string | null;
  productName: string;
  categoryId: string;
  categoryName: string;
  variantName: string | null;
  basePrice: Decimal;
  addonsPrice: Decimal;
  unitPrice: Decimal;
  quantity: number;
  lineTotal: Decimal;
  isTaxable: boolean;
  notes: string | null;
  addons: {
    addonId: string;
    addonGroupId: string;
    addonName: string;
    groupName: string;
    price: Decimal;
  }[];
}

const productPricingInclude = {
  category: true,
  variants: { where: { archivedAt: null, isActive: true } },
  addonGroups: {
    include: {
      addonGroup: {
        include: { items: { include: { addon: true } } },
      },
    },
  },
} satisfies Prisma.ProductInclude;

const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  DINE_IN: "dine-in",
  TAKEAWAY: "takeaway",
  DELIVERY: "delivery",
};

/**
 * Validates order lines against the live menu and prices them from the database.
 * Client-supplied prices are never accepted — only ids, quantities and notes.
 */
export async function priceItems(
  transaction: TransactionClient,
  items: OrderItemInput[],
  orderType: OrderType,
): Promise<PricedItem[]> {
  const productIds = [...new Set(items.map((item) => item.productId))];
  const products = await transaction.product.findMany({
    where: { id: { in: productIds } },
    include: productPricingInclude,
  });
  const productsById = new Map(products.map((product) => [product.id, product]));

  const errors: FieldError[] = [];
  const pricedItems: PricedItem[] = [];

  items.forEach((item, index) => {
    const itemFieldPath = (name: string) => `items.${index}.${name}`;
    const addItemError = (name: string, message: string) => errors.push({ field: itemFieldPath(name), message });
    const product = productsById.get(item.productId);

    if (
      !product ||
      product.archivedAt ||
      !product.isActive ||
      product.category.archivedAt ||
      !product.category.isActive
    ) {
      return addItemError("productId", "Product is not on the menu");
    }
    if (!product.isAvailable) return addItemError("productId", `${product.name} is currently unavailable`);
    if (!product.availableOrderTypes.includes(orderType)) {
      return addItemError(
        "productId",
        `${product.name} is not available for ${ORDER_TYPE_LABEL[orderType]} orders`,
      );
    }

    // Variant rules: BASE_PRICE products never take a variant; VARIANT_REQUIRED products always do.
    let basePrice = money(product.basePrice);
    let variantName: string | null = null;
    if (product.pricingMode === "VARIANT_REQUIRED") {
      if (!item.variantId) return addItemError("variantId", `Choose a size/option for ${product.name}`);
      const variant = product.variants.find((candidateVariant) => candidateVariant.id === item.variantId);
      if (!variant) return addItemError("variantId", `Selected variant does not belong to ${product.name}`);
      basePrice = money(variant.price);
      variantName = variant.name;
    } else if (item.variantId) {
      return addItemError("variantId", `${product.name} does not use variants`);
    }

    // Add-on rules, validated per group attached to this product.
    const groups = new Map(
      product.addonGroups
        .filter((productAddonGroup) => productAddonGroup.addonGroup.isActive && !productAddonGroup.addonGroup.archivedAt)
        .map((productAddonGroup) => [productAddonGroup.addonGroupId, productAddonGroup.addonGroup]),
    );
    const selectedByGroup = new Map<string, string[]>();
    for (const selection of item.addons) {
      const selectedAddonIds = selectedByGroup.get(selection.addonGroupId) ?? [];
      selectedAddonIds.push(selection.addonId);
      selectedByGroup.set(selection.addonGroupId, selectedAddonIds);
    }

    const addons: PricedItem["addons"] = [];
    let addonError = false;
    for (const [groupId, addonIds] of selectedByGroup) {
      const group = groups.get(groupId);
      if (!group) {
        addItemError("addons", `An add-on group is not available for ${product.name}`);
        addonError = true;
        continue;
      }
      if (new Set(addonIds).size !== addonIds.length) {
        addItemError("addons", `Duplicate selection in "${group.name}"`);
        addonError = true;
        continue;
      }
      for (const addonId of addonIds) {
        const membership = group.items.find((groupItem) => groupItem.addonId === addonId);
        if (!membership || !membership.addon.isActive || membership.addon.archivedAt) {
          addItemError("addons", `An option in "${group.name}" is not available`);
          addonError = true;
          continue;
        }
        addons.push({
          addonId,
          addonGroupId: group.id,
          addonName: membership.addon.name,
          groupName: group.name,
          price: money(membership.addon.price),
        });
      }
    }
    for (const group of groups.values()) {
      const count = selectedByGroup.get(group.id)?.length ?? 0;
      const maximumSelections = group.selectionType === "SINGLE" ? 1 : group.maxSelections;
      const minimumSelections = group.isRequired ? Math.max(1, group.minSelections) : group.minSelections;
      if (count < minimumSelections) {
        addItemError("addons", `"${group.name}" requires at least ${minimumSelections} selection(s)`);
        addonError = true;
      }
      if (maximumSelections !== null && count > maximumSelections) {
        addItemError("addons", `"${group.name}" allows at most ${maximumSelections} selection(s)`);
        addonError = true;
      }
    }
    if (addonError) return;

    const addonsPrice = addons.reduce((totalAddonPrice, addon) => totalAddonPrice.plus(addon.price), new Decimal(0));
    const unitPrice = basePrice.plus(addonsPrice);
    pricedItems.push({
      productId: product.id,
      variantId: item.variantId ?? null,
      productName: product.name,
      categoryId: product.categoryId,
      categoryName: product.category.name,
      variantName,
      basePrice,
      addonsPrice,
      unitPrice,
      quantity: item.quantity,
      lineTotal: roundMoneyToTwoDecimals(unitPrice.times(item.quantity)),
      isTaxable: product.isTaxable,
      notes: item.notes ?? null,
      addons,
    });
  });

  if (errors.length) throw ApiError.unprocessable("Some items could not be added", errors);
  return pricedItems;
}

/** Prisma nested-create payload for a priced item. */
export function pricedItemCreateData(item: PricedItem) {
  return {
    productId: item.productId,
    variantId: item.variantId,
    productName: item.productName,
    categoryId: item.categoryId,
    categoryName: item.categoryName,
    variantName: item.variantName,
    basePrice: item.basePrice.toFixed(2),
    addonsPrice: item.addonsPrice.toFixed(2),
    unitPrice: item.unitPrice.toFixed(2),
    quantity: item.quantity,
    lineTotal: item.lineTotal.toFixed(2),
    isTaxable: item.isTaxable,
    notes: item.notes,
    addons: {
      create: item.addons.map((addon) => ({
        addonId: addon.addonId,
        addonGroupId: addon.addonGroupId,
        addonName: addon.addonName,
        groupName: addon.groupName,
        price: addon.price.toFixed(2),
      })),
    },
  };
}
