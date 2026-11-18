import { Decimal } from "decimal.js";
import type { Prisma } from "@prisma/client";

/**
 * All money math goes through decimal.js — never JS floats.
 * Amounts are rounded half-up to 2 decimal places when persisted.
 */
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export type MoneyInput = Decimal.Value | Prisma.Decimal;

export function money(value: MoneyInput | null | undefined): Decimal {
  if (value === null || value === undefined) return new Decimal(0);
  return new Decimal(value.toString());
}

export function roundMoneyToTwoDecimals(value: Decimal): Decimal {
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** Serialize for API responses: fixed 2-dp string, never a float. */
export function toMoneyString(value: MoneyInput | null | undefined): string {
  return roundMoneyToTwoDecimals(money(value)).toFixed(2);
}

export function toNullableMoneyString(value: MoneyInput | null | undefined): string | null {
  return value === null || value === undefined ? null : toMoneyString(value);
}

export { Decimal };
