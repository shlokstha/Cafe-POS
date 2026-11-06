import { getData, getPage, patchData, postData } from "@/lib/http";
import type {
  CreateStaffPayload,
  StaffMember,
  StaffOption,
  StaffQueryParams,
  UpdateStaffPayload,
} from "../types/staff.types";

export const staffKeys = {
  all: ["staff"] as const,
  lists: () => [...staffKeys.all, "list"] as const,
  list: (params: StaffQueryParams) => [...staffKeys.lists(), params] as const,
  options: () => [...staffKeys.all, "options"] as const,
};

export const staffApi = {
  list: (params: StaffQueryParams, signal?: AbortSignal) =>
    getPage<StaffMember>("/users", params, { signal }),
  options: () => getData<StaffOption[]>("/users/options"),
  create: (body: CreateStaffPayload) => postData<StaffMember>("/users", body),
  update: (id: string, body: UpdateStaffPayload) => patchData<StaffMember>(`/users/${id}`, body),
  resetPassword: (id: string, temporaryPassword: string) =>
    postData<null>(`/users/${id}/reset-password`, { temporaryPassword }),
};
