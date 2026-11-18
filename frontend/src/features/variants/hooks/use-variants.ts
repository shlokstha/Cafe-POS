import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { variantApi, variantKeys } from "../api/variant-api";
import type { VariantPayload, VariantQueryParams } from "../types/variant.types";

export function useVariants(variantQueryParams: VariantQueryParams, enabled = true) {
  return useQuery({
    queryKey: variantKeys.list(variantQueryParams),
    queryFn: ({ signal }) => variantApi.list(variantQueryParams, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useVariantProductOptions() {
  return useQuery({
    queryKey: variantKeys.productOptions(),
    queryFn: variantApi.productOptions,
    staleTime: 5 * 60_000,
  });
}

/** Variant changes alter product details and the POS catalog. */
function useInvalidateVariants() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: variantKeys.all });
    void queryClient.invalidateQueries({ queryKey: ["products"] });
  };
}

export function useCreateVariant() {
  const invalidateVariantsQueries = useInvalidateVariants();
  return useMutation({
    mutationFn: (body: VariantPayload) => variantApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (variant) => {
      toast.success(`Variant "${variant.name}" added`);
      invalidateVariantsQueries();
    },
  });
}

export function useUpdateVariant() {
  const invalidateVariantsQueries = useInvalidateVariants();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Omit<VariantPayload, "productId">> }) =>
      variantApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (variant) => {
      toast.success(`Variant "${variant.name}" updated`);
      invalidateVariantsQueries();
    },
  });
}

/** Sets a variant as its product's default (non-form action, errors toast globally). */
export function useSetDefaultVariant() {
  const invalidateVariantsQueries = useInvalidateVariants();
  return useMutation({
    mutationFn: (id: string) => variantApi.update(id, { isDefault: true }),
    onSuccess: (variant) => {
      toast.success(`"${variant.name}" is now the default`);
      invalidateVariantsQueries();
    },
  });
}

export function useArchiveVariant() {
  const invalidateVariantsQueries = useInvalidateVariants();
  return useMutation({
    mutationFn: variantApi.archive,
    onSuccess: () => {
      toast.success("Variant archived");
      invalidateVariantsQueries();
    },
  });
}
