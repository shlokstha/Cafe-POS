import type { ListParams, Money, OrderType } from "@/types/api";

export type PricingMode = "BASE_PRICE" | "VARIANT_REQUIRED";

export interface ProductListItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  sku: string | null;
  category: { id: string; name: string };
  basePrice: Money;
  pricingMode: PricingMode;
  isTaxable: boolean;
  availableOrderTypes: OrderType[];
  isAvailable: boolean;
  isActive: boolean;
  displayOrder: number;
  archivedAt: string | null;
  variantCount: number;
  addonGroupCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDetail {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  sku: string | null;
  categoryId: string;
  category: { id: string; name: string };
  basePrice: Money;
  pricingMode: PricingMode;
  isTaxable: boolean;
  availableOrderTypes: OrderType[];
  isAvailable: boolean;
  isActive: boolean;
  displayOrder: number;
  archivedAt: string | null;
  variants: {
    id: string;
    name: string;
    price: Money;
    isDefault: boolean;
    isActive: boolean;
    displayOrder: number;
  }[];
  addonGroups: {
    addonGroupId: string;
    displayOrder: number;
    name: string;
    selectionType: "SINGLE" | "MULTIPLE";
    isRequired: boolean;
    isActive: boolean;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductQueryParams extends ListParams {
  categoryId?: string;
  isActive?: boolean;
  isAvailable?: boolean;
  archived?: boolean;
}

export interface ProductPayload {
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  sku?: string | null;
  categoryId: string;
  basePrice: Money;
  pricingMode: PricingMode;
  isTaxable: boolean;
  availableOrderTypes: OrderType[];
  isAvailable: boolean;
  isActive: boolean;
  displayOrder: number;
  addonGroupIds: string[];
}

export interface CreateProductPayload extends ProductPayload {
  variants: { name: string; price: Money; isDefault: boolean }[];
}
