import { isIPv4 } from "node:net";
import { z } from "zod";

/** Deliberately conservative: /24 ends are blocked even on larger private subnets. */
export function isPrivatePrinterAddress(value: string): boolean {
  if (!isIPv4(value)) return false;
  const [a, b, , d] = value.split(".").map(Number);
  return (
    d !== 0 &&
    d !== 255 &&
    (a === 10 || (a === 172 && b! >= 16 && b! <= 31) || (a === 192 && b === 168))
  );
}

const fields = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[^\p{Cc}\p{Cf}]+$/u, "Control characters are not allowed"),
    ipAddress: z
      .string()
      .refine(
        isPrivatePrinterAddress,
        "Use a private IPv4 unicast address (not a network/broadcast end)",
      ),
    port: z.literal(9100),
    printerType: z.enum(["EPSON", "STAR"]),
    paperWidth: z.union([z.literal(58), z.literal(80)]),
    isDefault: z.boolean(),
    isActive: z.boolean(),
  })
  .strict();

const activeDefault = (value: { isDefault?: boolean; isActive?: boolean }) =>
  !(value.isDefault && value.isActive === false);

export const createPrinterSchema = fields
  .extend({
    port: fields.shape.port.default(9100),
    printerType: fields.shape.printerType.default("EPSON"),
    paperWidth: fields.shape.paperWidth.default(80),
    isDefault: fields.shape.isDefault.default(false),
    isActive: fields.shape.isActive.default(true),
  })
  .refine(activeDefault, "Default printer must be active");

export const updatePrinterSchema = fields
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field")
  .refine(activeDefault, "Default printer must be active");

export const printOrderSchema = z.object({ printerId: z.uuid().optional() }).strict();
export const printKitchenOrderSchema = z.object({ printerId: z.uuid().optional() }).strict();
export type PrintKitchenOrderInput = z.infer<typeof printKitchenOrderSchema>;
export type CreatePrinterInput = z.infer<typeof createPrinterSchema>;
export type UpdatePrinterInput = z.infer<typeof updatePrinterSchema>;
export type PrintOrderInput = z.infer<typeof printOrderSchema>;
