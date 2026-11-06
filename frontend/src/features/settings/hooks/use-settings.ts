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
  const qc = useQueryClient();
  return useMutation({
    mutationFn: settingsApi.update,
    meta: { skipErrorToast: true },
    onSuccess: (data) => qc.setQueryData(settingsKeys.detail(), data),
  });
}

/** Currency/time-zone aware formatters driven by business settings. */
export function useFormatters() {
  const { data } = useSettings();
  const symbol = data?.currencySymbol ?? "";
  const timeZone = data?.timezone;
  const money = useCallback(
    (v: string | number | null | undefined) => formatMoney(v, { symbol }),
    [symbol],
  );
  const today = useCallback(() => todayIn(timeZone), [timeZone]);
  return { money, symbol, timeZone, today, settings: data };
}
