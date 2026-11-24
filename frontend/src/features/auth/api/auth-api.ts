import { AppError } from "@/lib/api-error";
import { getData, postData } from "@/lib/http";
import type { ChangePasswordRequest, LoginRequest, SessionUser } from "../types/auth.types";

export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
  branding: () => [...authKeys.all, "branding"] as const,
};

export const authApi = {
  branding: () => getData<{ businessName: string }>("/auth/branding"),
  /** Returns null when not signed in (401) instead of throwing. */
  async me(): Promise<SessionUser | null> {
    try {
      return await getData<SessionUser>("/auth/me");
    } catch (err) {
      if (err instanceof AppError && err.status === 401) return null;
      throw err;
    }
  },
  login: (body: LoginRequest) => postData<SessionUser>("/auth/login", body),
  logout: () => postData<null>("/auth/logout"),
  changePassword: (body: ChangePasswordRequest) =>
    postData<SessionUser>("/auth/change-password", body),
};
