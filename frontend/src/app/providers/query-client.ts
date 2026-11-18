import { MutationCache, QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppError } from "@/lib/api-error";

const NON_RETRYABLE_STATUS_CODES = new Set([400, 401, 403, 404, 409, 413, 422]);

declare module "@tanstack/react-query" {
  interface Register {
    defaultError: AppError;
    mutationMeta: { skipErrorToast?: boolean };
  }
}

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      // Field-level validation errors are shown inline by forms.
      if (mutation.meta?.skipErrorToast) return;
      if (error instanceof AppError && error.status === 422 && error.fieldErrors.length) {
        toast.error(error.fieldErrors[0]!.message);
        return;
      }
      toast.error(error.message);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: (failureCount, error) =>
        !(error instanceof AppError && NON_RETRYABLE_STATUS_CODES.has(error.status)) && failureCount < 2,
    },
    mutations: { retry: false },
  },
});
