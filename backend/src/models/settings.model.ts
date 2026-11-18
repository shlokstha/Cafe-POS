import type { BusinessSetting } from "@prisma/client";
import { z } from "zod";
import { prisma, type DatabaseClient } from "../db.js";
import { toMoneyString } from "../lib/money.js";
import {
  assetUrl,
  moneySchema,
  optionalText,
  orderTypeSchema,
  paymentMethodSchema,
  percentSchema,
} from "../lib/validation.js";

const isValidTimeZone = (timezone: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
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

export function toSettingsDto(settings: BusinessSetting) {
  return {
    businessName: settings.businessName,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    taxRegistrationNumber: settings.taxRegistrationNumber,
    logoUrl: settings.logoUrl,
    currency: settings.currency,
    currencySymbol: settings.currencySymbol,
    timezone: settings.timezone,
    dateFormat: settings.dateFormat,
    timeFormat: settings.timeFormat,
    taxEnabled: settings.taxEnabled,
    taxName: settings.taxName,
    taxRate: toMoneyString(settings.taxRate),
    taxOnServiceCharge: settings.taxOnServiceCharge,
    serviceChargeEnabled: settings.serviceChargeEnabled,
    serviceChargeRate: toMoneyString(settings.serviceChargeRate),
    serviceChargeOrderTypes: settings.serviceChargeOrderTypes,
    defaultDeliveryFee: toMoneyString(settings.defaultDeliveryFee),
    cashierMaxDiscountPercent: toMoneyString(settings.cashierMaxDiscountPercent),
    receiptHeader: settings.receiptHeader,
    receiptFooter: settings.receiptFooter,
    receiptShowLogo: settings.receiptShowLogo,
    orderNumberPrefix: settings.orderNumberPrefix,
    enabledPaymentMethods: settings.enabledPaymentMethods,
    updatedAt: settings.updatedAt,
  };
}

export const SETTINGS_ID = "default";

/** The single settings row; created with safe defaults (tax/service disabled) if missing. */
export function getSettings(database: DatabaseClient = prisma) {
  return database.businessSetting.upsert({
    where: { id: SETTINGS_ID },
    update: {},
    create: { id: SETTINGS_ID, businessName: "My Café" },
  });
}
