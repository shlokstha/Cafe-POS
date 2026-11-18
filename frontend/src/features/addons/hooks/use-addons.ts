import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { addonApi, addonGroupApi, addonGroupKeys, addonKeys } from "../api/addon-api";
import type {
  AddonGroupPayload,
  AddonGroupQueryParams,
  AddonPayload,
  AddonQueryParams,
} from "../types/addon.types";

/** Add-on changes affect groups, product details and the POS catalog. */
function useInvalidateAddons() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: addonKeys.all });
    void queryClient.invalidateQueries({ queryKey: addonGroupKeys.all });
    void queryClient.invalidateQueries({ queryKey: ["products"] });
  };
}

// ─── Add-ons ─────────────────────────────────────────────────────────────────

export function useAddons(addonQueryParams: AddonQueryParams) {
  return useQuery({
    queryKey: addonKeys.list(addonQueryParams),
    queryFn: ({ signal }) => addonApi.list(addonQueryParams, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAddonOptions() {
  return useQuery({ queryKey: addonKeys.options(), queryFn: addonApi.options, staleTime: 60_000 });
}

export function useCreateAddon() {
  const invalidateAddonsQueries = useInvalidateAddons();
  return useMutation({
    mutationFn: (body: AddonPayload) => addonApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (addon) => {
      toast.success(`Add-on "${addon.name}" created`);
      invalidateAddonsQueries();
    },
  });
}

export function useUpdateAddon() {
  const invalidateAddonsQueries = useInvalidateAddons();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<AddonPayload> }) =>
      addonApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (addon) => {
      toast.success(`Add-on "${addon.name}" updated`);
      invalidateAddonsQueries();
    },
  });
}

export function useArchiveAddon() {
  const invalidateAddonsQueries = useInvalidateAddons();
  return useMutation({
    mutationFn: addonApi.archive,
    onSuccess: () => {
      toast.success("Add-on archived");
      invalidateAddonsQueries();
    },
  });
}

export function useRestoreAddon() {
  const invalidateAddonsQueries = useInvalidateAddons();
  return useMutation({
    mutationFn: addonApi.restore,
    onSuccess: (addon) => {
      toast.success(`Add-on "${addon.name}" restored`);
      invalidateAddonsQueries();
    },
  });
}

// ─── Add-on groups ───────────────────────────────────────────────────────────

export function useAddonGroups(addonGroupQueryParams: AddonGroupQueryParams) {
  return useQuery({
    queryKey: addonGroupKeys.list(addonGroupQueryParams),
    queryFn: ({ signal }) => addonGroupApi.list(addonGroupQueryParams, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAddonGroupOptions() {
  return useQuery({
    queryKey: addonGroupKeys.options(),
    queryFn: addonGroupApi.options,
    staleTime: 60_000,
  });
}

export function useAddonGroup(id: string | undefined) {
  return useQuery({
    queryKey: addonGroupKeys.detail(id ?? ""),
    queryFn: () => addonGroupApi.get(id!),
    enabled: Boolean(id),
  });
}

export function useCreateAddonGroup() {
  const invalidateAddonsQueries = useInvalidateAddons();
  return useMutation({
    mutationFn: (body: AddonGroupPayload) => addonGroupApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (addonGroup) => {
      toast.success(`Group "${addonGroup.name}" created`);
      invalidateAddonsQueries();
    },
  });
}

export function useUpdateAddonGroup() {
  const invalidateAddonsQueries = useInvalidateAddons();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<AddonGroupPayload> }) =>
      addonGroupApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (addonGroup) => {
      toast.success(`Group "${addonGroup.name}" saved`);
      invalidateAddonsQueries();
    },
  });
}

export function useArchiveAddonGroup() {
  const invalidateAddonsQueries = useInvalidateAddons();
  return useMutation({
    mutationFn: addonGroupApi.archive,
    onSuccess: () => {
      toast.success("Add-on group archived");
      invalidateAddonsQueries();
    },
  });
}

export function useRestoreAddonGroup() {
  const invalidateAddonsQueries = useInvalidateAddons();
  return useMutation({
    mutationFn: addonGroupApi.restore,
    onSuccess: (addonGroup) => {
      toast.success(`Group "${addonGroup.name}" restored`);
      invalidateAddonsQueries();
    },
  });
}
