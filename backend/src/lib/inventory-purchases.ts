import { ApiError } from "./http.js";
import { money, roundMoneyToTwoDecimals } from "./money.js";

/** Purchase-based cost, not stock valuation or COGS. */
export function calculatePurchaseTotal(quantity: string, unitCost: string): string {
  const total = roundMoneyToTwoDecimals(money(quantity).times(money(unitCost)));
  if (!total.isFinite() || total.lte(0) || total.gt("9999999999.99")) {
    throw ApiError.unprocessable("Purchase total must be between 0.01 and 9999999999.99", [
      { field: "unitCost", message: "Quantity × cost per quantity produces an invalid total" },
    ]);
  }
  return total.toFixed(2);
}
