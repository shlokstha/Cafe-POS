import { getData, getPage, patchData, postData } from "@/lib/http";
import type {
  Customer,
  CustomerDetail,
  CustomerOrder,
  CustomerPayload,
  CustomerQueryParams,
} from "../types/customer.types";

export const customerKeys = {
  all: ["customers"] as const,
  lists: () => [...customerKeys.all, "list"] as const,
  list: (params: CustomerQueryParams) => [...customerKeys.lists(), params] as const,
  search: (q: string) => [...customerKeys.all, "search", q] as const,
  details: () => [...customerKeys.all, "detail"] as const,
  detail: (id: string) => [...customerKeys.details(), id] as const,
  orders: (id: string, params: { page: number; limit: number }) =>
    [...customerKeys.detail(id), "orders", params] as const,
};

export const customerApi = {
  list: (params: CustomerQueryParams, signal?: AbortSignal) =>
    getPage<Customer>("/customers", params, { signal }),
  search: (q: string, signal?: AbortSignal) =>
    getData<Customer[]>("/customers/search", { params: { q }, signal }),
  get: (id: string) => getData<CustomerDetail>(`/customers/${id}`),
  orders: (id: string, params: { page: number; limit: number }, signal?: AbortSignal) =>
    getPage<CustomerOrder>(`/customers/${id}/orders`, params, { signal }),
  create: (body: CustomerPayload) => postData<Customer>("/customers", body),
  update: (id: string, body: Partial<CustomerPayload>) =>
    patchData<Customer>(`/customers/${id}`, body),
};
