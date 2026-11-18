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
  list: (customerQueryParams: CustomerQueryParams) => [...customerKeys.lists(), customerQueryParams] as const,
  search: (searchTerm: string) => [...customerKeys.all, "search", searchTerm] as const,
  details: () => [...customerKeys.all, "detail"] as const,
  detail: (id: string) => [...customerKeys.details(), id] as const,
  orders: (id: string, customerQueryParams: { page: number; limit: number }) =>
    [...customerKeys.detail(id), "orders", customerQueryParams] as const,
};

export const customerApi = {
  list: (customerQueryParams: CustomerQueryParams, signal?: AbortSignal) =>
    getPage<Customer>("/customers", customerQueryParams, { signal }),
  search: (searchTerm: string, signal?: AbortSignal) =>
    getData<Customer[]>("/customers/search", { params: { q: searchTerm }, signal }),
  get: (id: string) => getData<CustomerDetail>(`/customers/${id}`),
  orders: (id: string, customerQueryParams: { page: number; limit: number }, signal?: AbortSignal) =>
    getPage<CustomerOrder>(`/customers/${id}/orders`, customerQueryParams, { signal }),
  create: (body: CustomerPayload) => postData<Customer>("/customers", body),
  update: (id: string, body: Partial<CustomerPayload>) =>
    patchData<Customer>(`/customers/${id}`, body),
};
