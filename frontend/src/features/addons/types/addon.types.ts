import type { ListParams, Money } from "@/types/api";

export type SelectionType = "SINGLE" | "MULTIPLE";

export interface Addon {
  id: string;
  name: string;
  price: Money;
  isActive: boolean;
  archivedAt: string | null;
  groupCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AddonGroupItem {
  addonId: string;
  name: string;
  price: Money;
  isDefault: boolean;
  displayOrder: number;
  isActive: boolean;
}

export interface AddonGroup {
  id: string;
  name: string;
  description: string | null;
  selectionType: SelectionType;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number | null;
  isActive: boolean;
  archivedAt: string | null;
  productCount: number;
  items: AddonGroupItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AddonGroupOption {
  id: string;
  name: string;
  selectionType: SelectionType;
  isRequired: boolean;
  isActive: boolean;
}

export interface AddonQueryParams extends ListParams {
  isActive?: boolean;
  archived?: boolean;
}

export type AddonGroupQueryParams = AddonQueryParams;

export interface AddonPayload {
  name: string;
  price: Money;
  isActive: boolean;
}

export interface AddonGroupPayload {
  name: string;
  description?: string | null;
  selectionType: SelectionType;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number | null;
  isActive: boolean;
  /** Ordered; array order is the display order. */
  items: { addonId: string; isDefault: boolean }[];
}
