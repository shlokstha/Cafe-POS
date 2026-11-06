import type { ListParams, Role } from "@/types/api";

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffOption {
  id: string;
  name: string;
  role: Role;
  isActive: boolean;
}

export interface StaffQueryParams extends ListParams {
  role?: Role;
  isActive?: boolean;
}

export interface CreateStaffPayload {
  name: string;
  email: string;
  role: Role;
  password: string;
}

export interface UpdateStaffPayload {
  name?: string;
  email?: string;
  role?: Role;
  isActive?: boolean;
}
