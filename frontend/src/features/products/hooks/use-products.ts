import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { productApi, productKeys } from "../api/product-api";
import type {
  CreateProductPayload,
  ProductPayload,
  ProductQueryParams,
} from "../types/product.types";

export function useProducts(productQueryParams: ProductQueryParams) {
  return useQuery({
    queryKey: productKeys.list(productQueryParams),
    queryFn: ({ signal }) => productApi.list(productQueryParams, signal),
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
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: productKeys.all });
    void queryClient.invalidateQueries({ queryKey: ["categories"] });
    void queryClient.invalidateQueries({ queryKey: ["variants"] });
    void queryClient.invalidateQueries({ queryKey: ["addon-groups"] });
  };
}

export function useCreateProduct() {
  const invalidateProductsQueries = useInvalidateProducts();
  return useMutation({
    mutationFn: (body: CreateProductPayload) => productApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (product) => {
      toast.success(`Product "${product.name}" created`);
      invalidateProductsQueries();
    },
  });
}

export function useUpdateProduct() {
  const invalidateProductsQueries = useInvalidateProducts();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<ProductPayload> }) =>
      productApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (product) => {
      toast.success(`Product "${product.name}" saved`);
      invalidateProductsQueries();
    },
  });
}

/** Quick availability toggle for one or many products (e.g. sold out today). */
export function useSetAvailability() {
  const invalidateProductsQueries = useInvalidateProducts();
  return useMutation({
    mutationFn: async ({ ids, isAvailable }: { ids: string[]; isAvailable: boolean }) => {
      for (const id of ids) await productApi.update(id, { isAvailable });
      return { count: ids.length, isAvailable };
    },
    onSuccess: ({ count, isAvailable }) =>
      toast.success(`${count} product(s) marked ${isAvailable ? "available" : "unavailable"}`),
    onSettled: () => invalidateProductsQueries(),
  });
}

export function useArchiveProduct() {
  const invalidateProductsQueries = useInvalidateProducts();
  return useMutation({
    mutationFn: productApi.archive,
    onSuccess: (product) => {
      toast.success(`Product "${product.name}" archived`);
      invalidateProductsQueries();
    },
  });
}

export function useRestoreProduct() {
  const invalidateProductsQueries = useInvalidateProducts();
  return useMutation({
    mutationFn: productApi.restore,
    onSuccess: (product) => {
      toast.success(`Product "${product.name}" restored`);
      invalidateProductsQueries();
    },
  });
}
