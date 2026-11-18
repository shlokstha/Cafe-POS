import { deleteData, getData, getPage, patchData, postData } from "@/lib/http";
import type {
  Addon,
  AddonGroup,
  AddonGroupOption,
  AddonGroupPayload,
  AddonGroupQueryParams,
  AddonPayload,
  AddonQueryParams,
} from "../types/addon.types";

export const addonKeys = {
  all: ["addons"] as const,
  lists: () => [...addonKeys.all, "list"] as const,
  list: (addonQueryParams: AddonQueryParams) => [...addonKeys.lists(), addonQueryParams] as const,
  options: () => [...addonKeys.all, "options"] as const,
};

export const addonGroupKeys = {
  all: ["addon-groups"] as const,
  lists: () => [...addonGroupKeys.all, "list"] as const,
  list: (addonGroupQueryParams: AddonGroupQueryParams) => [...addonGroupKeys.lists(), addonGroupQueryParams] as const,
  options: () => [...addonGroupKeys.all, "options"] as const,
  details: () => [...addonGroupKeys.all, "detail"] as const,
  detail: (id: string) => [...addonGroupKeys.details(), id] as const,
};

export const addonApi = {
  list: (addonQueryParams: AddonQueryParams, signal?: AbortSignal) =>
    getPage<Addon>("/addons", addonQueryParams, { signal }),
  options: () => getData<Addon[]>("/addons/options"),
  create: (body: AddonPayload) => postData<Addon>("/addons", body),
  update: (id: string, body: Partial<AddonPayload>) => patchData<Addon>(`/addons/${id}`, body),
  archive: (id: string) => deleteData<null>(`/addons/${id}`),
  restore: (id: string) => postData<Addon>(`/addons/${id}/restore`),
};

export const addonGroupApi = {
  list: (addonGroupQueryParams: AddonGroupQueryParams, signal?: AbortSignal) =>
    getPage<AddonGroup>("/addon-groups", addonGroupQueryParams, { signal }),
  options: () => getData<AddonGroupOption[]>("/addon-groups/options"),
  get: (id: string) => getData<AddonGroup>(`/addon-groups/${id}`),
  create: (body: AddonGroupPayload) => postData<AddonGroup>("/addon-groups", body),
  update: (id: string, body: Partial<AddonGroupPayload>) =>
    patchData<AddonGroup>(`/addon-groups/${id}`, body),
  archive: (id: string) => deleteData<null>(`/addon-groups/${id}`),
  restore: (id: string) => postData<AddonGroup>(`/addon-groups/${id}/restore`),
};
