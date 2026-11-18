import type { Customer } from "@prisma/client";
import { z } from "zod";
import { listQuerySchema, optionalText, updateSchema } from "../lib/validation.js";

export const customerListQuerySchema = listQuerySchema(["name", "createdAt", "updatedAt"], "name");
export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;

export const customerSearchQuerySchema = z.object({ q: z.string().trim().min(1).max(60) });
export type CustomerSearchQuery = z.infer<typeof customerSearchQuerySchema>;

const customerPhoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s-]{6,20}$/, "Enter a valid phone number")
  .transform((phoneNumber) => phoneNumber.replace(/[\s-]/g, ""))
  .optional()
  .nullable()
  .or(z.literal("").transform(() => null));

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(120),
  phone: customerPhoneSchema,
  email: z
    .email("Enter a valid email")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
  address: optionalText(500),
  notes: optionalText(1000),
});
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;

export const updateCustomerSchema = updateSchema(createCustomerSchema);
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;

export const customerOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
export type CustomerOrdersQuery = z.infer<typeof customerOrdersQuerySchema>;

export function toCustomerDto(customer: Customer & { _count?: { orders: number } }) {
  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    address: customer.address,
    notes: customer.notes,
    orderCount: customer._count?.orders ?? 0,
    createdAt: customer.createdAt,
    updatedAt: customer.updatedAt,
  };
}

export const customerWithCount = { _count: { select: { orders: true } } } as const;
