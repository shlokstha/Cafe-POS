import type { ListParams } from "@/types/api";

export interface Category {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  archivedAt: string | null;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryOption {
  id: string;
  name: string;
  isActive: boolean;
  imageUrl: string | null;
}

export interface CategoryQueryParams extends ListParams {
  isActive?: boolean;
  archived?: boolean;
}

export interface CategoryPayload {
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface MoveProductsPayload {
  targetCategoryId: string;
  productIds?: string[];
}
