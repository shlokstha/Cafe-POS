import { z } from "zod";
import { hasPermission, PERMISSIONS } from "../config.js";
import type { AuthUser } from "../types.js";

export const passwordPolicy = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password is too long")
  .refine((password) => /[A-Za-z]/.test(password) && /\d/.test(password), "Password must contain letters and numbers");

export const loginSchema = z.object({
  email: z.email("Enter a valid email").trim().toLowerCase(),
  password: z.string().min(1, "Password is required").max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").max(128),
    newPassword: passwordPolicy,
  })
  .refine((passwordChange) => passwordChange.currentPassword !== passwordChange.newPassword, {
    path: ["newPassword"],
    message: "New password must differ from the current password",
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** Session user returned to the client: profile plus the permissions of its role. */
export function toSessionUser(
  user: Pick<AuthUser, "id" | "name" | "email" | "role" | "mustChangePassword">,
) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
    permissions: PERMISSIONS.filter((permission) => hasPermission(user.role, permission)),
  };
}
