import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(10, "At least 10 characters")
      .refine((inputValue) => /[A-Za-z]/.test(inputValue) && /\d/.test(inputValue), "Use letters and numbers"),
    confirmPassword: z.string(),
  })
  .refine((formValues) => formValues.newPassword === formValues.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })
  .refine((formValues) => formValues.newPassword !== formValues.currentPassword, {
    path: ["newPassword"],
    message: "Choose a new password",
  });
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
