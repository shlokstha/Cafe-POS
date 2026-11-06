import { useEffect, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toaster, toast } from "sonner";
import { authKeys, resetSession } from "@/features/auth";
import { onUnauthorized } from "@/lib/api-client";
import { queryClient } from "./query-client";

function SessionExpiryListener() {
  useEffect(() => {
    const unsubscribe = onUnauthorized(() => {
      if (queryClient.getQueryData(authKeys.me())) {
        toast.error("Your session has expired. Please sign in again.");
      }
      resetSession(queryClient, null);
    });
    return () => {
      unsubscribe();
    };
  }, []);
  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionExpiryListener />
      {children}
      <Toaster position="top-right" richColors closeButton duration={4000} />
      {import.meta.env.DEV && <ReactQueryDevtools buttonPosition="bottom-left" />}
    </QueryClientProvider>
  );
}
