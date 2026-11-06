import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { variantApi, variantKeys } from "../api/variant-api";
import type { VariantPayload, VariantQueryParams } from "../types/variant.types";

export function useVariants(params: VariantQueryParams, enabled = true) {
  return useQuery({
    queryKey: variantKeys.list(params),
    queryFn: ({ signal }) => variantApi.list(params, signal),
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
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: variantKeys.all });
    void qc.invalidateQueries({ queryKey: ["products"] });
  };
}

export function useCreateVariant() {
  const invalidate = useInvalidateVariants();
  return useMutation({
    mutationFn: (body: VariantPayload) => variantApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (v) => {
      toast.success(`Variant "${v.name}" added`);
      invalidate();
    },
  });
}

export function useUpdateVariant() {
  const invalidate = useInvalidateVariants();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Omit<VariantPayload, "productId">> }) =>
      variantApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (v) => {
      toast.success(`Variant "${v.name}" updated`);
      invalidate();
    },
  });
}

/** Sets a variant as its product's default (non-form action, errors toast globally). */
export function useSetDefaultVariant() {
  const invalidate = useInvalidateVariants();
  return useMutation({
    mutationFn: (id: string) => variantApi.update(id, { isDefault: true }),
    onSuccess: (v) => {
      toast.success(`"${v.name}" is now the default`);
      invalidate();
    },
  });
}

export function useArchiveVariant() {
  const invalidate = useInvalidateVariants();
  return useMutation({
    mutationFn: variantApi.archive,
    onSuccess: () => {
      toast.success("Variant archived");
      invalidate();
    },
  });
}
