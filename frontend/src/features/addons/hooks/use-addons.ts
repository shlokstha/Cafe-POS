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
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: addonKeys.all });
    void qc.invalidateQueries({ queryKey: addonGroupKeys.all });
    void qc.invalidateQueries({ queryKey: ["products"] });
  };
}

// ─── Add-ons ─────────────────────────────────────────────────────────────────

export function useAddons(params: AddonQueryParams) {
  return useQuery({
    queryKey: addonKeys.list(params),
    queryFn: ({ signal }) => addonApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAddonOptions() {
  return useQuery({ queryKey: addonKeys.options(), queryFn: addonApi.options, staleTime: 60_000 });
}

export function useCreateAddon() {
  const invalidate = useInvalidateAddons();
  return useMutation({
    mutationFn: (body: AddonPayload) => addonApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (a) => {
      toast.success(`Add-on "${a.name}" created`);
      invalidate();
    },
  });
}

export function useUpdateAddon() {
  const invalidate = useInvalidateAddons();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<AddonPayload> }) =>
      addonApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (a) => {
      toast.success(`Add-on "${a.name}" updated`);
      invalidate();
    },
  });
}

export function useArchiveAddon() {
  const invalidate = useInvalidateAddons();
  return useMutation({
    mutationFn: addonApi.archive,
    onSuccess: () => {
      toast.success("Add-on archived");
      invalidate();
    },
  });
}

export function useRestoreAddon() {
  const invalidate = useInvalidateAddons();
  return useMutation({
    mutationFn: addonApi.restore,
    onSuccess: (a) => {
      toast.success(`Add-on "${a.name}" restored`);
      invalidate();
    },
  });
}

// ─── Add-on groups ───────────────────────────────────────────────────────────

export function useAddonGroups(params: AddonGroupQueryParams) {
  return useQuery({
    queryKey: addonGroupKeys.list(params),
    queryFn: ({ signal }) => addonGroupApi.list(params, signal),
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
  const invalidate = useInvalidateAddons();
  return useMutation({
    mutationFn: (body: AddonGroupPayload) => addonGroupApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (g) => {
      toast.success(`Group "${g.name}" created`);
      invalidate();
    },
  });
}

export function useUpdateAddonGroup() {
  const invalidate = useInvalidateAddons();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<AddonGroupPayload> }) =>
      addonGroupApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (g) => {
      toast.success(`Group "${g.name}" saved`);
      invalidate();
    },
  });
}

export function useArchiveAddonGroup() {
  const invalidate = useInvalidateAddons();
  return useMutation({
    mutationFn: addonGroupApi.archive,
    onSuccess: () => {
      toast.success("Add-on group archived");
      invalidate();
    },
  });
}

export function useRestoreAddonGroup() {
  const invalidate = useInvalidateAddons();
  return useMutation({
    mutationFn: addonGroupApi.restore,
    onSuccess: (g) => {
      toast.success(`Group "${g.name}" restored`);
      invalidate();
    },
  });
}
