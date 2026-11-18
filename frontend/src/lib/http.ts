import type { AxiosRequestConfig } from "axios";
import type { ApiResponse, Paginated } from "@/types/api";
import { apiClient } from "./api-client";

/** Removes empty values so they are not sent as query parameters. */
export function cleanParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ""),
  ) as Partial<T>;
}

export async function getData<T>(url: string, config?: AxiosRequestConfig) {
  const response = await apiClient.get<ApiResponse<T>>(url, config);
  return response.data.data;
}

export async function getPage<T>(
  url: string,
  params: object,
  config?: AxiosRequestConfig,
): Promise<Paginated<T>> {
  const response = await apiClient.get<ApiResponse<T[]>>(url, {
    ...config,
    params: cleanParams(params),
  });
  return { items: response.data.data, meta: response.data.meta! };
}

export async function postData<T>(url: string, body?: unknown, config?: AxiosRequestConfig) {
  const response = await apiClient.post<ApiResponse<T>>(url, body, config);
  return response.data.data;
}

export async function patchData<T>(url: string, body?: unknown) {
  const response = await apiClient.patch<ApiResponse<T>>(url, body);
  return response.data.data;
}

export async function putData<T>(url: string, body?: unknown) {
  const response = await apiClient.put<ApiResponse<T>>(url, body);
  return response.data.data;
}

export async function deleteData<T>(url: string) {
  const response = await apiClient.delete<ApiResponse<T>>(url);
  return response.data.data;
}
