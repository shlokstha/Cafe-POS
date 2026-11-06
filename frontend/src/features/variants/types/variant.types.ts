import type { ListParams, Money } from "@/types/api";

export interface Variant {
  id: string;
  productId: string;
  product: { id: string; name: string };
  name: string;
  price: Money;
  isDefault: boolean;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface VariantQueryParams extends ListParams {
  productId?: string;
  isActive?: boolean;
}

export interface VariantPayload {
  productId: string;
  name: string;
  price: Money;
  isDefault: boolean;
  isActive: boolean;
  displayOrder: number;
}

export interface ProductOption {
  id: string;
  name: string;
  pricingMode: "BASE_PRICE" | "VARIANT_REQUIRED";
}
