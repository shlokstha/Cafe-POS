import type { AxiosRequestConfig } from "axios";
import type { ApiResponse, Paginated } from "@/types/api";
import { apiClient } from "./api-client";

/** Removes empty values so they are not sent as query parameters. */
export function cleanParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""),
  ) as Partial<T>;
}

export async function getData<T>(url: string, config?: AxiosRequestConfig) {
  const res = await apiClient.get<ApiResponse<T>>(url, config);
  return res.data.data;
}

export async function getPage<T>(
  url: string,
  params: object,
  config?: AxiosRequestConfig,
): Promise<Paginated<T>> {
  const res = await apiClient.get<ApiResponse<T[]>>(url, {
    ...config,
    params: cleanParams(params),
  });
  return { items: res.data.data, meta: res.data.meta! };
}

export async function postData<T>(url: string, body?: unknown, config?: AxiosRequestConfig) {
  const res = await apiClient.post<ApiResponse<T>>(url, body, config);
  return res.data.data;
}

export async function patchData<T>(url: string, body?: unknown) {
  const res = await apiClient.patch<ApiResponse<T>>(url, body);
  return res.data.data;
}

export async function putData<T>(url: string, body?: unknown) {
  const res = await apiClient.put<ApiResponse<T>>(url, body);
  return res.data.data;
}

export async function deleteData<T>(url: string) {
  const res = await apiClient.delete<ApiResponse<T>>(url);
  return res.data.data;
}
