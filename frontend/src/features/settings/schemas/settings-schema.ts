import { z } from "zod";
import { moneyString } from "@/lib/schema";

const percent = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,3}(\.\d{1,2})?$/, `${label} must be a number with up to 2 decimals`)
    .refine((inputValue) => Number(inputValue) <= 100, `${label} cannot exceed 100%`);

export const DATE_FORMATS = ["yyyy-MM-dd", "dd/MM/yyyy", "MM/dd/yyyy", "dd MMM yyyy"] as const;
export const TIME_FORMATS = ["HH:mm", "hh:mm a"] as const;

export const settingsSchema = z.object({
  businessName: z.string().trim().min(1, "Business name is required").max(120),
  address: z.string().trim().max(300),
  phone: z.string().trim().max(30),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  taxRegistrationNumber: z.string().trim().max(40),
  logoUrl: z.string().nullable(),
  currency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "Use a 3-letter ISO currency code"),
  currencySymbol: z.string().trim().min(1, "Symbol is required").max(8),
  timezone: z.string().min(1, "Choose a time zone"),
  dateFormat: z.enum(DATE_FORMATS),
  timeFormat: z.enum(TIME_FORMATS),
  taxEnabled: z.boolean(),
  taxName: z.string().trim().min(1, "Tax name is required").max(20),
  taxRate: percent("Tax rate"),
  taxOnServiceCharge: z.boolean(),
  serviceChargeEnabled: z.boolean(),
  serviceChargeRate: percent("Service charge"),
  serviceChargeOrderTypes: z.array(z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY"])),
  defaultDeliveryFee: moneyString("Delivery fee"),
  cashierMaxDiscountPercent: percent("Discount limit"),
  receiptHeader: z.string().trim().max(300),
  receiptFooter: z.string().trim().max(300),
  receiptShowLogo: z.boolean(),
  orderNumberPrefix: z
    .string()
    .trim()
    .regex(/^[A-Z0-9]{1,10}$/, "Use 1–10 uppercase letters or digits"),
  enabledPaymentMethods: z
    .array(z.enum(["CASH", "CARD", "QR", "WALLET", "OTHER"]))
    .min(1, "Enable at least one payment method"),
});
export type SettingsFormValues = z.infer<typeof settingsSchema>;
