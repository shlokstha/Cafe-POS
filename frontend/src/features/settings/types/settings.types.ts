import type { Money, OrderType, PaymentMethod } from "@/types/api";

export interface BusinessSettings {
  businessName: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  taxRegistrationNumber: string | null;
  logoUrl: string | null;
  currency: string;
  currencySymbol: string;
  timezone: string;
  dateFormat: string;
  timeFormat: string;
  taxEnabled: boolean;
  taxName: string;
  taxRate: Money;
  taxOnServiceCharge: boolean;
  serviceChargeEnabled: boolean;
  serviceChargeRate: Money;
  serviceChargeOrderTypes: OrderType[];
  defaultDeliveryFee: Money;
  cashierMaxDiscountPercent: Money;
  receiptHeader: string | null;
  receiptFooter: string | null;
  receiptShowLogo: boolean;
  orderNumberPrefix: string;
  enabledPaymentMethods: PaymentMethod[];
  updatedAt: string;
}

export type UpdateSettingsRequest = Partial<Omit<BusinessSettings, "updatedAt">>;
