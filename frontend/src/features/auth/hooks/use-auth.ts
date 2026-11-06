import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { authApi, authKeys } from "../api/auth-api";
import type { Permission, SessionUser } from "../types/auth.types";

export function resetSession(qc: QueryClient, user: SessionUser | null) {
  qc.setQueryData(authKeys.me(), user);
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== authKeys.all[0] });
}

export function useAuth() {
  const query = useQuery({
    queryKey: authKeys.me(),
    queryFn: authApi.me,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const user = query.data ?? null;
  const can = useCallback(
    (permission: Permission) => Boolean(user?.permissions.includes(permission)),
    [user],
  );
  return { user, isLoading: query.isLoading, error: query.error, can };
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authApi.login,
    meta: { skipErrorToast: true },
    onSuccess: (user) => resetSession(qc, user),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => resetSession(qc, null),
  });
}

export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authApi.changePassword,
    meta: { skipErrorToast: true },
    onSuccess: (user) => qc.setQueryData(authKeys.me(), user),
  });
}
