import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth";
import { formatMoney, todayIn } from "@/lib/format";
import { settingsApi, settingsKeys } from "../api/settings-api";

export function useSettings() {
  const { user } = useAuth();
  return useQuery({
    queryKey: settingsKeys.detail(),
    queryFn: settingsApi.get,
    staleTime: 10 * 60_000,
    enabled: Boolean(user && !user.mustChangePassword),
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: settingsApi.update,
    meta: { skipErrorToast: true },
    onSuccess: (savedSettings) => queryClient.setQueryData(settingsKeys.detail(), savedSettings),
  });
}

/** Currency/time-zone aware formatters driven by business settings. */
export function useFormatters() {
  const { data: settingsData } = useSettings();
  const symbol = settingsData?.currencySymbol ?? "";
  const timeZone = settingsData?.timezone;
  const money = useCallback(
    (inputValue: string | number | null | undefined) => formatMoney(inputValue, { symbol }),
    [symbol],
  );
  const today = useCallback(() => todayIn(timeZone), [timeZone]);
  return { money, symbol, timeZone, today, settings: settingsData };
}
