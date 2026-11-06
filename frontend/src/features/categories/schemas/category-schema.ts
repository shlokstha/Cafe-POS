import { z } from "zod";

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(80, "Keep it under 80 characters"),
  description: z.string().trim().max(500).optional(),
  imageUrl: z.string().nullable().optional(),
  displayOrder: z
    .number({ error: "Enter a number" })
    .int("Whole numbers only")
    .min(0, "Cannot be negative"),
  isActive: z.boolean(),
});
export type CategoryFormValues = z.infer<typeof categorySchema>;
