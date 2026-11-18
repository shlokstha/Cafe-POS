import { deleteData, getData, getPage, patchData, postData } from "@/lib/http";
import type {
  CreateProductPayload,
  ProductDetail,
  ProductListItem,
  ProductPayload,
  ProductQueryParams,
} from "../types/product.types";

/** Everything product-related (including the POS catalog) lives under ["products"]. */
export const productKeys = {
  all: ["products"] as const,
  lists: () => [...productKeys.all, "list"] as const,
  list: (productQueryParams: ProductQueryParams) => [...productKeys.lists(), productQueryParams] as const,
  details: () => [...productKeys.all, "detail"] as const,
  detail: (id: string) => [...productKeys.details(), id] as const,
};

export const productApi = {
  list: (productQueryParams: ProductQueryParams, signal?: AbortSignal) =>
    getPage<ProductListItem>("/products", productQueryParams, { signal }),
  get: (id: string) => getData<ProductDetail>(`/products/${id}`),
  create: (body: CreateProductPayload) => postData<ProductDetail>("/products", body),
  update: (id: string, body: Partial<ProductPayload>) =>
    patchData<ProductDetail>(`/products/${id}`, body),
  archive: (id: string) => deleteData<ProductDetail>(`/products/${id}`),
  restore: (id: string) => postData<ProductDetail>(`/products/${id}/restore`),
};
