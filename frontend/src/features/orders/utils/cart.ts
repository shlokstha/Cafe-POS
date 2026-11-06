import type { OrderType } from "@/types/api";
import type {
  AddonSelection,
  CatalogProduct,
  OrderItem,
  OrderItemInput,
} from "../types/order.types";

/** A line in an unsaved (draft) cart. Display fields are for labels only; prices come from the server quote. */
export interface DraftLine {
  key: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  notes: string | null;
  addons: AddonSelection[];
  productName: string;
  variantName: string | null;
  addonNames: string[];
}

export interface LineCustomization {
  variantId: string | null;
  quantity: number;
  notes: string | null;
  addons: AddonSelection[];
}

export function lineLabel(product: CatalogProduct, c: LineCustomization) {
  const variant = product.variants.find((v) => v.id === c.variantId);
  const addonNames = c.addons.flatMap((sel) => {
    const addon = product.addonGroups
      .find((g) => g.id === sel.addonGroupId)
      ?.addons.find((a) => a.id === sel.addonId);
    return addon ? [addon.name] : [];
  });
  return { productName: product.name, variantName: variant?.name ?? null, addonNames };
}

/** Same product + variant + add-ons + notes merges into one line. */
export function lineSignature(l: Pick<DraftLine, "productId" | "variantId" | "addons" | "notes">) {
  const addons = [...l.addons]
    .map((a) => `${a.addonGroupId}:${a.addonId}`)
    .sort()
    .join(",");
  return `${l.productId}|${l.variantId ?? ""}|${addons}|${l.notes ?? ""}`;
}

export function toItemInput(l: DraftLine): OrderItemInput {
  return {
    productId: l.productId,
    variantId: l.variantId,
    quantity: l.quantity,
    notes: l.notes,
    addons: l.addons,
  };
}

/** Rebuilds the customization of a saved order line (for editing it). */
export function itemCustomization(item: OrderItem): LineCustomization {
  return {
    variantId: item.variantId,
    quantity: item.quantity,
    notes: item.notes,
    addons: item.addons.map((a) => ({ addonGroupId: a.addonGroupId, addonId: a.addonId })),
  };
}

/** Default selection for a product: default variant and default add-ons. */
export function defaultCustomization(product: CatalogProduct): LineCustomization {
  const variant = product.variants.find((v) => v.isDefault) ?? product.variants[0];
  return {
    variantId: product.pricingMode === "VARIANT_REQUIRED" ? (variant?.id ?? null) : null,
    quantity: 1,
    notes: null,
    addons: product.addonGroups.flatMap((g) => {
      const defaults = g.addons.filter((a) => a.isDefault);
      const picked = g.selectionType === "SINGLE" ? defaults.slice(0, 1) : defaults;
      return picked.map((a) => ({ addonGroupId: g.id, addonId: a.id }));
    }),
  };
}

export function needsCustomization(product: CatalogProduct) {
  return product.variants.length > 1 || product.addonGroups.length > 0;
}

/** Display-only unit price estimate for the customization dialog (server prices are authoritative). */
export function estimateUnitPrice(product: CatalogProduct, c: LineCustomization) {
  const base =
    product.pricingMode === "VARIANT_REQUIRED"
      ? Number(product.variants.find((v) => v.id === c.variantId)?.price ?? 0)
      : Number(product.basePrice);
  const addons = c.addons.reduce((sum, sel) => {
    const addon = product.addonGroups
      .find((g) => g.id === sel.addonGroupId)
      ?.addons.find((a) => a.id === sel.addonId);
    return sum + Number(addon?.price ?? 0);
  }, 0);
  return base + addons;
}

/** Lowest price shown on the product tile. */
export function displayPrice(product: CatalogProduct) {
  if (product.pricingMode === "VARIANT_REQUIRED" && product.variants.length) {
    return {
      from: product.variants.length > 1,
      amount: Math.min(...product.variants.map((v) => Number(v.price))),
    };
  }
  return { from: false, amount: Number(product.basePrice) };
}

export function groupSelectionError(group: CatalogProduct["addonGroups"][number], count: number) {
  const max = group.selectionType === "SINGLE" ? 1 : group.maxSelections;
  const min = group.isRequired ? Math.max(1, group.minSelections) : group.minSelections;
  if (count < min) return `Choose at least ${min}`;
  if (max !== null && count > max) return `Choose at most ${max}`;
  return null;
}

export function groupRuleText(group: CatalogProduct["addonGroups"][number]) {
  if (group.selectionType === "SINGLE")
    return group.isRequired ? "Required · choose 1" : "Optional · choose up to 1";
  const min = group.isRequired ? Math.max(1, group.minSelections) : group.minSelections;
  const max = group.maxSelections;
  if (min && max) return min === max ? `Choose ${min}` : `Choose ${min}–${max}`;
  if (min) return `Choose at least ${min}`;
  if (max) return `Optional · up to ${max}`;
  return "Optional";
}

export function isAvailableFor(product: CatalogProduct, type: OrderType) {
  return product.availableOrderTypes.includes(type);
}
