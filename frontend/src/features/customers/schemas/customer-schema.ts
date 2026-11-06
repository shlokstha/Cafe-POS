import { z } from "zod";

export const customerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[0-9\s-]{6,20})?$/, "Enter a valid phone number"),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  address: z.string().trim().max(500),
  notes: z.string().trim().max(1000),
});
export type CustomerFormValues = z.infer<typeof customerSchema>;
