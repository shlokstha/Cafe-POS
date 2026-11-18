import { z } from "zod";

const role = z.enum(["OWNER", "MANAGER", "CASHIER"]);

export const passwordField = z
  .string()
  .min(10, "At least 10 characters")
  .max(128)
  .refine((inputValue) => /[A-Za-z]/.test(inputValue) && /\d/.test(inputValue), "Use letters and numbers");

export const createStaffSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.email("Enter a valid email"),
  role,
  password: passwordField,
});
export type CreateStaffValues = z.infer<typeof createStaffSchema>;

export const editStaffSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.email("Enter a valid email"),
  role,
  isActive: z.boolean(),
});
export type EditStaffValues = z.infer<typeof editStaffSchema>;

export const resetPasswordSchema = z.object({ temporaryPassword: passwordField });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
