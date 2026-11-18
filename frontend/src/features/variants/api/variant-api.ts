import { deleteData, getPage, patchData, postData } from "@/lib/http";
import type {
  ProductOption,
  Variant,
  VariantPayload,
  VariantQueryParams,
} from "../types/variant.types";

export const variantKeys = {
  all: ["variants"] as const,
  lists: () => [...variantKeys.all, "list"] as const,
  list: (variantQueryParams: VariantQueryParams) => [...variantKeys.lists(), variantQueryParams] as const,
  productOptions: () => [...variantKeys.all, "product-options"] as const,
};

export const variantApi = {
  list: (variantQueryParams: VariantQueryParams, signal?: AbortSignal) =>
    getPage<Variant>("/variants", variantQueryParams, { signal }),
  create: (body: VariantPayload) => postData<Variant>("/variants", body),
  update: (id: string, body: Partial<Omit<VariantPayload, "productId">>) =>
    patchData<Variant>(`/variants/${id}`, body),
  archive: (id: string) => deleteData<null>(`/variants/${id}`),
  /** Products for filter/select inputs (first 100 by name; enough for a café menu). */
  productOptions: async () => {
    const page = await getPage<ProductOption>("/products", {
      page: 1,
      limit: 100,
      sortBy: "name",
      sortOrder: "asc",
    });
    return page.items.map(({ id, name, pricingMode }) => ({ id, name, pricingMode }));
  },
};
