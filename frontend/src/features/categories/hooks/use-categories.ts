import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { categoryApi, categoryKeys } from "../api/category-api";
import type {
  CategoryPayload,
  CategoryQueryParams,
  MoveProductsPayload,
} from "../types/category.types";

export function useCategories(params: CategoryQueryParams) {
  return useQuery({
    queryKey: categoryKeys.list(params),
    queryFn: ({ signal }) => categoryApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCategoryOptions() {
  return useQuery({
    queryKey: categoryKeys.options(),
    queryFn: categoryApi.options,
    staleTime: 5 * 60_000,
  });
}

/** Category changes affect product lists and the POS catalog, so those caches are refreshed too. */
function useInvalidateMenu() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: categoryKeys.all });
    void qc.invalidateQueries({ queryKey: ["products"] });
  };
}

export function useCreateCategory() {
  const invalidate = useInvalidateMenu();
  return useMutation({
    mutationFn: (body: CategoryPayload) => categoryApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (c) => {
      toast.success(`Category "${c.name}" created`);
      invalidate();
    },
  });
}

export function useUpdateCategory() {
  const invalidate = useInvalidateMenu();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<CategoryPayload> }) =>
      categoryApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (c) => {
      toast.success(`Category "${c.name}" updated`);
      invalidate();
    },
  });
}

export function useArchiveCategory() {
  const invalidate = useInvalidateMenu();
  return useMutation({
    mutationFn: categoryApi.archive,
    onSuccess: (c) => {
      toast.success(`Category "${c.name}" archived`);
      invalidate();
    },
  });
}

export function useRestoreCategory() {
  const invalidate = useInvalidateMenu();
  return useMutation({
    mutationFn: categoryApi.restore,
    onSuccess: (c) => {
      toast.success(`Category "${c.name}" restored`);
      invalidate();
    },
  });
}

export function useMoveProducts() {
  const invalidate = useInvalidateMenu();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: MoveProductsPayload }) =>
      categoryApi.moveProducts(id, body),
    onSuccess: (r) => {
      toast.success(`${r.moved} product(s) moved`);
      invalidate();
    },
  });
}
