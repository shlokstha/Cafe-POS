import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { authApi, authKeys } from "../api/auth-api";
import type { Permission, SessionUser } from "../types/auth.types";

export function resetSession(queryClient: QueryClient, user: SessionUser | null) {
  queryClient.setQueryData(authKeys.me(), user);
  queryClient.removeQueries({ predicate: (cachedQuery) => cachedQuery.queryKey[0] !== authKeys.all[0] });
}

export function useAuth() {
  const sessionQuery = useQuery({
    queryKey: authKeys.me(),
    queryFn: authApi.me,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const user = sessionQuery.data ?? null;
  const can = useCallback(
    (permission: Permission) => Boolean(user?.permissions.includes(permission)),
    [user],
  );
  return { user, isLoading: sessionQuery.isLoading, error: sessionQuery.error, can };
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.login,
    meta: { skipErrorToast: true },
    onSuccess: (user) => resetSession(queryClient, user),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => resetSession(queryClient, null),
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.changePassword,
    meta: { skipErrorToast: true },
    onSuccess: (user) => queryClient.setQueryData(authKeys.me(), user),
  });
}
