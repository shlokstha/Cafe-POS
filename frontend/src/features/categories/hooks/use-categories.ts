import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { categoryApi, categoryKeys } from "../api/category-api";
import type {
  CategoryPayload,
  CategoryQueryParams,
  MoveProductsPayload,
} from "../types/category.types";

export function useCategories(categoryQueryParams: CategoryQueryParams) {
  return useQuery({
    queryKey: categoryKeys.list(categoryQueryParams),
    queryFn: ({ signal }) => categoryApi.list(categoryQueryParams, signal),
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
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: categoryKeys.all });
    void queryClient.invalidateQueries({ queryKey: ["products"] });
  };
}

export function useCreateCategory() {
  const invalidateMenuQueries = useInvalidateMenu();
  return useMutation({
    mutationFn: (body: CategoryPayload) => categoryApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (category) => {
      toast.success(`Category "${category.name}" created`);
      invalidateMenuQueries();
    },
  });
}

export function useUpdateCategory() {
  const invalidateMenuQueries = useInvalidateMenu();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<CategoryPayload> }) =>
      categoryApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (category) => {
      toast.success(`Category "${category.name}" updated`);
      invalidateMenuQueries();
    },
  });
}

export function useArchiveCategory() {
  const invalidateMenuQueries = useInvalidateMenu();
  return useMutation({
    mutationFn: categoryApi.archive,
    onSuccess: (category) => {
      toast.success(`Category "${category.name}" archived`);
      invalidateMenuQueries();
    },
  });
}

export function useRestoreCategory() {
  const invalidateMenuQueries = useInvalidateMenu();
  return useMutation({
    mutationFn: categoryApi.restore,
    onSuccess: (category) => {
      toast.success(`Category "${category.name}" restored`);
      invalidateMenuQueries();
    },
  });
}

export function useMoveProducts() {
  const invalidateMenuQueries = useInvalidateMenu();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: MoveProductsPayload }) =>
      categoryApi.moveProducts(id, body),
    onSuccess: (moveResult) => {
      toast.success(`${moveResult.moved} product(s) moved`);
      invalidateMenuQueries();
    },
  });
}
