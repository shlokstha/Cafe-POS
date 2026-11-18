import type { ListParams, Money, OrderStatus } from "@/types/api";

export interface RestaurantTable {
  id: string;
  name: string;
  section: string | null;
  floorIsActive: boolean;
  capacity: number;
  isActive: boolean;
  sortOrder: number;
  isOccupied: boolean;
  activeOrder: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    total: Money;
    guestCount: number | null;
    createdAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface TableQueryParams extends ListParams {
  section?: string;
  isActive?: boolean;
}

export interface TablePayload {
  name: string;
  section?: string | null;
  capacity: number;
  isActive: boolean;
  sortOrder: number;
}

export interface Floor {
  id: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
  tableCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FloorPayload {
  name: string;
  isActive?: boolean;
  sortOrder?: number;
}
