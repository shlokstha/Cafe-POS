import type { User } from "@prisma/client";
import { z } from "zod";
import { listQuerySchema, queryBoolean } from "../lib/validation.js";
import { passwordPolicy } from "./auth.model.js";

const staffRoleSchema = z.enum(["OWNER", "MANAGER", "CASHIER"]);

// ─── Request schemas ─────────────────────────────────────────────────────────

export const userListQuerySchema = listQuerySchema(
  ["name", "email", "role", "createdAt", "lastLoginAt"],
  "name",
).extend({
  role: staffRoleSchema.optional(),
  isActive: queryBoolean.optional(),
});
export type UserListQuery = z.infer<typeof userListQuerySchema>;

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.email("Enter a valid email").trim().toLowerCase(),
  role: staffRoleSchema,
  password: passwordPolicy,
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.email().trim().toLowerCase(),
    role: staffRoleSchema,
    isActive: z.boolean(),
  })
  .partial()
  .refine((userChanges) => Object.keys(userChanges).length > 0, "Provide at least one field to update");
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const resetPasswordSchema = z.object({ temporaryPassword: passwordPolicy });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

// ─── Response shape ──────────────────────────────────────────────────────────

/** Public staff record — never includes the password hash. */
export function toUserDto(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
