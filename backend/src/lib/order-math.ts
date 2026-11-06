import type { DiscountType, OrderStatus, OrderType, PaymentStatus, Prisma } from "@prisma/client";
import type { Tx } from "../db.js";
import { ApiError, type FieldError } from "./http.js";
import { Decimal, money, round2, type MoneyInput } from "./money.js";

/*
 * Order money rules shared by the order and payment controllers:
 * totals calculation, derived payment status, and server-side item pricing.
 */

// ─── Totals ──────────────────────────────────────────────────────────────────

export interface CalcLine {
  lineTotal: MoneyInput;
  isTaxable: boolean;
}

export interface CalcInput {
  lines: CalcLine[];
  discount: { type: DiscountType; value: MoneyInput } | null;
  /** Percentage (0–100). Pass 0 when service charge does not apply to the order type. */
  serviceChargeRate: MoneyInput;
  /** Percentage (0–100). Pass 0 when tax is disabled. */
  taxRate: MoneyInput;
  taxOnServiceCharge: boolean;
  deliveryFee: MoneyInput;
}

export interface CalcResult {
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
export function calculateOrderTotals(input: CalcInput): CalcResult {
  const subtotal = round2(
    input.lines.reduce((sum, l) => sum.plus(money(l.lineTotal)), new Decimal(0)),
  );
  const taxableSubtotal = input.lines
    .filter((l) => l.isTaxable)
    .reduce((sum, l) => sum.plus(money(l.lineTotal)), new Decimal(0));

  let discountAmount = new Decimal(0);
  if (input.discount && subtotal.gt(0)) {
    const value = money(input.discount.value);
    discountAmount =
      input.discount.type === "PERCENTAGE"
        ? round2(subtotal.times(Decimal.min(value, HUNDRED)).div(HUNDRED))
        : round2(Decimal.min(value, subtotal));
  }

  const net = subtotal.minus(discountAmount);
  const serviceChargeAmount = round2(net.times(money(input.serviceChargeRate)).div(HUNDRED));

  const discountRatio = subtotal.gt(0) ? net.div(subtotal) : new Decimal(0);
  const taxableNet = taxableSubtotal.times(discountRatio);
  const taxBase = taxableNet.plus(input.taxOnServiceCharge ? serviceChargeAmount : 0);
  const taxAmount = round2(taxBase.times(money(input.taxRate)).div(HUNDRED));

  const deliveryFee = round2(money(input.deliveryFee));
  const total = net.plus(serviceChargeAmount).plus(taxAmount).plus(deliveryFee);

  return {
    subtotal,
    discountAmount,
    serviceChargeAmount,
    taxAmount,
    deliveryFee,
    total: round2(total),
  };
}

/** Equivalent percentage of a discount relative to the subtotal (for permission checks). */
export function discountPercentOf(subtotal: MoneyInput, discountAmount: MoneyInput): Decimal {
  const sub = money(subtotal);
  if (sub.lte(0)) return new Decimal(0);
  return money(discountAmount).times(HUNDRED).div(sub);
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
  const p = money(paid);
  const r = money(refunded);
  if (r.gt(0)) return p.minus(r).lte(0) ? "REFUNDED" : "PARTIALLY_REFUNDED";
  if (p.lte(0)) return "UNPAID";
  return p.gte(money(total)) ? "PAID" : "PARTIALLY_PAID";
}

export function netPaid(order: { amountPaid: MoneyInput; amountRefunded: MoneyInput }) {
  return money(order.amountPaid).minus(money(order.amountRefunded));
}

export const ACTIVE_STATUSES: OrderStatus[] = ["OPEN", "HELD"];

export async function recordStatusChange(
  tx: Tx,
  orderId: string,
  from: OrderStatus | null,
  to: OrderStatus,
  changedById: string,
  note?: string | null,
) {
  await tx.orderStatusHistory.create({
    data: { orderId, fromStatus: from, toStatus: to, changedById, note: note ?? null },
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

const productInclude = {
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
  tx: Tx,
  items: OrderItemInput[],
  orderType: OrderType,
): Promise<PricedItem[]> {
  const productIds = [...new Set(items.map((i) => i.productId))];
  const products = await tx.product.findMany({
    where: { id: { in: productIds } },
    include: productInclude,
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const errors: FieldError[] = [];
  const priced: PricedItem[] = [];

  items.forEach((item, index) => {
    const field = (name: string) => `items.${index}.${name}`;
    const fail = (name: string, message: string) => errors.push({ field: field(name), message });
    const product = byId.get(item.productId);

    if (
      !product ||
      product.archivedAt ||
      !product.isActive ||
      product.category.archivedAt ||
      !product.category.isActive
    ) {
      return fail("productId", "Product is not on the menu");
    }
    if (!product.isAvailable) return fail("productId", `${product.name} is currently unavailable`);
    if (!product.availableOrderTypes.includes(orderType)) {
      return fail(
        "productId",
        `${product.name} is not available for ${ORDER_TYPE_LABEL[orderType]} orders`,
      );
    }

    // Variant rules: BASE_PRICE products never take a variant; VARIANT_REQUIRED products always do.
    let basePrice = money(product.basePrice);
    let variantName: string | null = null;
    if (product.pricingMode === "VARIANT_REQUIRED") {
      if (!item.variantId) return fail("variantId", `Choose a size/option for ${product.name}`);
      const variant = product.variants.find((v) => v.id === item.variantId);
      if (!variant) return fail("variantId", `Selected variant does not belong to ${product.name}`);
      basePrice = money(variant.price);
      variantName = variant.name;
    } else if (item.variantId) {
      return fail("variantId", `${product.name} does not use variants`);
    }

    // Add-on rules, validated per group attached to this product.
    const groups = new Map(
      product.addonGroups
        .filter((g) => g.addonGroup.isActive && !g.addonGroup.archivedAt)
        .map((g) => [g.addonGroupId, g.addonGroup]),
    );
    const selectedByGroup = new Map<string, string[]>();
    for (const sel of item.addons) {
      const list = selectedByGroup.get(sel.addonGroupId) ?? [];
      list.push(sel.addonId);
      selectedByGroup.set(sel.addonGroupId, list);
    }

    const addons: PricedItem["addons"] = [];
    let addonError = false;
    for (const [groupId, addonIds] of selectedByGroup) {
      const group = groups.get(groupId);
      if (!group) {
        fail("addons", `An add-on group is not available for ${product.name}`);
        addonError = true;
        continue;
      }
      if (new Set(addonIds).size !== addonIds.length) {
        fail("addons", `Duplicate selection in "${group.name}"`);
        addonError = true;
        continue;
      }
      for (const addonId of addonIds) {
        const membership = group.items.find((i) => i.addonId === addonId);
        if (!membership || !membership.addon.isActive || membership.addon.archivedAt) {
          fail("addons", `An option in "${group.name}" is not available`);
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
      const max = group.selectionType === "SINGLE" ? 1 : group.maxSelections;
      const min = group.isRequired ? Math.max(1, group.minSelections) : group.minSelections;
      if (count < min) {
        fail("addons", `"${group.name}" requires at least ${min} selection(s)`);
        addonError = true;
      }
      if (max !== null && count > max) {
        fail("addons", `"${group.name}" allows at most ${max} selection(s)`);
        addonError = true;
      }
    }
    if (addonError) return;

    const addonsPrice = addons.reduce((s, a) => s.plus(a.price), new Decimal(0));
    const unitPrice = basePrice.plus(addonsPrice);
    priced.push({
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
      lineTotal: round2(unitPrice.times(item.quantity)),
      isTaxable: product.isTaxable,
      notes: item.notes ?? null,
      addons,
    });
  });

  if (errors.length) throw ApiError.unprocessable("Some items could not be added", errors);
  return priced;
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
      create: item.addons.map((a) => ({
        addonId: a.addonId,
        addonGroupId: a.addonGroupId,
        addonName: a.addonName,
        groupName: a.groupName,
        price: a.price.toFixed(2),
      })),
    },
  };
}
