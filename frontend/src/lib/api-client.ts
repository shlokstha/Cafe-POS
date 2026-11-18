import axios from "axios";
import { toAppError } from "./api-error";

/** Single shared HTTP client. All feature API modules use this instance. */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  timeout: 15_000,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
  // Session is an HttpOnly cookie; nothing sensitive is stored in JS-readable storage.
  withCredentials: true,
  // Double-submit CSRF: echo the readable csrf_token cookie in a header on unsafe requests.
  xsrfCookieName: "csrf_token",
  xsrfHeaderName: "X-CSRF-Token",
  withXSRFToken: true,
});

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

/** Lets the auth layer react to expired sessions without the client knowing about routing. */
export function onUnauthorized(listener: UnauthorizedListener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const appError = toAppError(error);
    const requestUrl: string = error?.config?.url ?? "";
    // A 401 from anything but the login/me endpoints means the session ended.
    // There is no token refresh, so this cannot loop.
    if (appError.status === 401 && !requestUrl.startsWith("/auth/login") && !requestUrl.startsWith("/auth/me")) {
      unauthorizedListeners.forEach((listener) => listener());
    }
    return Promise.reject(appError);
  },
);
