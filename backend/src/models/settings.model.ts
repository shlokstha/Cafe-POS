import type { BusinessSetting } from "@prisma/client";
import { z } from "zod";
import { prisma, type Db } from "../db.js";
import { toMoneyString } from "../lib/money.js";
import {
  assetUrl,
  moneySchema,
  optionalText,
  orderTypeSchema,
  paymentMethodSchema,
  percentSchema,
} from "../lib/validation.js";

const isValidTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

export const updateSettingsSchema = z
  .object({
    businessName: z.string().trim().min(1, "Business name is required").max(120),
    address: optionalText(300),
    phone: optionalText(30),
    email: z
      .email()
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    taxRegistrationNumber: optionalText(40),
    logoUrl: assetUrl,
    currency: z.string().trim().length(3, "Use a 3-letter ISO currency code").toUpperCase(),
    currencySymbol: z.string().trim().min(1).max(8),
    timezone: z.string().refine(isValidTimeZone, "Unknown time zone"),
    dateFormat: z.enum(["yyyy-MM-dd", "dd/MM/yyyy", "MM/dd/yyyy", "dd MMM yyyy"]),
    timeFormat: z.enum(["HH:mm", "hh:mm a"]),
    taxEnabled: z.boolean(),
    taxName: z.string().trim().min(1).max(20),
    taxRate: percentSchema,
    taxOnServiceCharge: z.boolean(),
    serviceChargeEnabled: z.boolean(),
    serviceChargeRate: percentSchema,
    serviceChargeOrderTypes: z.array(orderTypeSchema).max(3),
    defaultDeliveryFee: moneySchema,
    cashierMaxDiscountPercent: percentSchema,
    receiptHeader: optionalText(300),
    receiptFooter: optionalText(300),
    receiptShowLogo: z.boolean(),
    orderNumberPrefix: z
      .string()
      .trim()
      .regex(/^[A-Z0-9]{1,10}$/, "Use 1–10 uppercase letters or digits"),
    enabledPaymentMethods: z
      .array(paymentMethodSchema)
      .min(1, "Enable at least one payment method"),
  })
  .partial();
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

export function toSettingsDto(s: BusinessSetting) {
  return {
    businessName: s.businessName,
    address: s.address,
    phone: s.phone,
    email: s.email,
    taxRegistrationNumber: s.taxRegistrationNumber,
    logoUrl: s.logoUrl,
    currency: s.currency,
    currencySymbol: s.currencySymbol,
    timezone: s.timezone,
    dateFormat: s.dateFormat,
    timeFormat: s.timeFormat,
    taxEnabled: s.taxEnabled,
    taxName: s.taxName,
    taxRate: toMoneyString(s.taxRate),
    taxOnServiceCharge: s.taxOnServiceCharge,
    serviceChargeEnabled: s.serviceChargeEnabled,
    serviceChargeRate: toMoneyString(s.serviceChargeRate),
    serviceChargeOrderTypes: s.serviceChargeOrderTypes,
    defaultDeliveryFee: toMoneyString(s.defaultDeliveryFee),
    cashierMaxDiscountPercent: toMoneyString(s.cashierMaxDiscountPercent),
    receiptHeader: s.receiptHeader,
    receiptFooter: s.receiptFooter,
    receiptShowLogo: s.receiptShowLogo,
    orderNumberPrefix: s.orderNumberPrefix,
    enabledPaymentMethods: s.enabledPaymentMethods,
    updatedAt: s.updatedAt,
  };
}

export const SETTINGS_ID = "default";

/** The single settings row; created with safe defaults (tax/service disabled) if missing. */
export function getSettings(db: Db = prisma) {
  return db.businessSetting.upsert({
    where: { id: SETTINGS_ID },
    update: {},
    create: { id: SETTINGS_ID, businessName: "My Café" },
  });
}
