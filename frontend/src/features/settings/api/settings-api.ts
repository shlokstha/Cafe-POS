import { getData, patchData } from "@/lib/http";
import type { BusinessSettings, UpdateSettingsRequest } from "../types/settings.types";

export const settingsKeys = {
  all: ["settings"] as const,
  detail: () => [...settingsKeys.all, "detail"] as const,
};

export const settingsApi = {
  get: () => getData<BusinessSettings>("/settings"),
  update: (body: UpdateSettingsRequest) => patchData<BusinessSettings>("/settings", body),
};
