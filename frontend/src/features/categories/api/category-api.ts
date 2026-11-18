import { deleteData, getData, getPage, patchData, postData } from "@/lib/http";
import type {
  Category,
  CategoryOption,
  CategoryPayload,
  CategoryQueryParams,
  MoveProductsPayload,
} from "../types/category.types";

export const categoryKeys = {
  all: ["categories"] as const,
  lists: () => [...categoryKeys.all, "list"] as const,
  list: (categoryQueryParams: CategoryQueryParams) => [...categoryKeys.lists(), categoryQueryParams] as const,
  options: () => [...categoryKeys.all, "options"] as const,
  details: () => [...categoryKeys.all, "detail"] as const,
  detail: (id: string) => [...categoryKeys.details(), id] as const,
};

export const categoryApi = {
  list: (categoryQueryParams: CategoryQueryParams, signal?: AbortSignal) =>
    getPage<Category>("/categories", categoryQueryParams, { signal }),
  options: () => getData<CategoryOption[]>("/categories/options"),
  get: (id: string) => getData<Category>(`/categories/${id}`),
  create: (body: CategoryPayload) => postData<Category>("/categories", body),
  update: (id: string, body: Partial<CategoryPayload>) =>
    patchData<Category>(`/categories/${id}`, body),
  archive: (id: string) => deleteData<Category>(`/categories/${id}`),
  restore: (id: string) => postData<Category>(`/categories/${id}/restore`),
  moveProducts: (id: string, body: MoveProductsPayload) =>
    postData<{ moved: number }>(`/categories/${id}/move-products`, body),
};
