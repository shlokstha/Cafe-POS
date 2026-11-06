import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { productApi, productKeys } from "../api/product-api";
import type {
  CreateProductPayload,
  ProductPayload,
  ProductQueryParams,
} from "../types/product.types";

export function useProducts(params: ProductQueryParams) {
  return useQuery({
    queryKey: productKeys.list(params),
    queryFn: ({ signal }) => productApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: productKeys.detail(id ?? ""),
    queryFn: () => productApi.get(id!),
    enabled: Boolean(id),
  });
}

/** Product changes affect lists, details, the POS catalog and category product counts. */
function useInvalidateProducts() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: productKeys.all });
    void qc.invalidateQueries({ queryKey: ["categories"] });
    void qc.invalidateQueries({ queryKey: ["variants"] });
    void qc.invalidateQueries({ queryKey: ["addon-groups"] });
  };
}

export function useCreateProduct() {
  const invalidate = useInvalidateProducts();
  return useMutation({
    mutationFn: (body: CreateProductPayload) => productApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (p) => {
      toast.success(`Product "${p.name}" created`);
      invalidate();
    },
  });
}

export function useUpdateProduct() {
  const invalidate = useInvalidateProducts();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<ProductPayload> }) =>
      productApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (p) => {
      toast.success(`Product "${p.name}" saved`);
      invalidate();
    },
  });
}

/** Quick availability toggle for one or many products (e.g. sold out today). */
export function useSetAvailability() {
  const invalidate = useInvalidateProducts();
  return useMutation({
    mutationFn: async ({ ids, isAvailable }: { ids: string[]; isAvailable: boolean }) => {
      for (const id of ids) await productApi.update(id, { isAvailable });
      return { count: ids.length, isAvailable };
    },
    onSuccess: ({ count, isAvailable }) =>
      toast.success(`${count} product(s) marked ${isAvailable ? "available" : "unavailable"}`),
    onSettled: () => invalidate(),
  });
}

export function useArchiveProduct() {
  const invalidate = useInvalidateProducts();
  return useMutation({
    mutationFn: productApi.archive,
    onSuccess: (p) => {
      toast.success(`Product "${p.name}" archived`);
      invalidate();
    },
  });
}

export function useRestoreProduct() {
  const invalidate = useInvalidateProducts();
  return useMutation({
    mutationFn: productApi.restore,
    onSuccess: (p) => {
      toast.success(`Product "${p.name}" restored`);
      invalidate();
    },
  });
}
