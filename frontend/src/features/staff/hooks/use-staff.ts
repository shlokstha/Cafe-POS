import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { staffApi, staffKeys } from "../api/staff-api";
import type {
  CreateStaffPayload,
  StaffQueryParams,
  UpdateStaffPayload,
} from "../types/staff.types";

export function useStaff(params: StaffQueryParams) {
  return useQuery({
    queryKey: staffKeys.list(params),
    queryFn: ({ signal }) => staffApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

/** Staff dropdown options (filters in reports, audit logs, payments). */
export function useStaffOptions(enabled = true) {
  return useQuery({
    queryKey: staffKeys.options(),
    queryFn: staffApi.options,
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useCreateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateStaffPayload) => staffApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (u) => {
      toast.success(`${u.name} added. They must set a new password at first sign-in.`);
      void qc.invalidateQueries({ queryKey: staffKeys.all });
    },
  });
}

export function useUpdateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateStaffPayload }) =>
      staffApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (u) => {
      toast.success(`${u.name} updated`);
      void qc.invalidateQueries({ queryKey: staffKeys.all });
    },
  });
}

export function useResetStaffPassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, temporaryPassword }: { id: string; temporaryPassword: string }) =>
      staffApi.resetPassword(id, temporaryPassword),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Temporary password set. The user's sessions were signed out.");
      void qc.invalidateQueries({ queryKey: staffKeys.all });
    },
  });
}
