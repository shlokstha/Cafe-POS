import { z } from "zod";

function isPrivateIpv4(value: string) {
  if (!/^(0|[1-9]\d{0,2})(\.(0|[1-9]\d{0,2})){3}$/.test(value)) return false;
  const [first, second, ...rest] = value.split(".").map(Number);
  if ([first, second, ...rest].some((part) => part > 255)) return false;
  return (
    first === 10 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}

export const printerSchema = z.object({
  name: z.string().trim().min(1, "Enter a printer name").max(100),
  ipAddress: z
    .string()
    .trim()
    .refine(isPrivateIpv4, "Enter a private IPv4 address (10.x, 172.16–31.x or 192.168.x)"),
  port: z.literal(9100),
  printerType: z.enum(["EPSON", "STAR"]),
  paperWidth: z.union([z.literal(58), z.literal(80)]),
  isDefault: z.boolean(),
  isActive: z.boolean(),
});

export type PrinterFormValues = z.infer<typeof printerSchema>;
