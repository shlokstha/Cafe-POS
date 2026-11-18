import { money, toMoneyString, type MoneyInput } from "./money.js";

type OptionalMoneyAmount = MoneyInput | null | undefined;
export interface ProfitLossInput {
  grossSales: OptionalMoneyAmount;
  discounts: OptionalMoneyAmount;
  serviceCharges: OptionalMoneyAmount;
  deliveryFees: OptionalMoneyAmount;
  refunds: OptionalMoneyAmount;
  inventoryPurchases: OptionalMoneyAmount;
  operatingExpenses: OptionalMoneyAmount;
  purchaseCount: number;
  expenseCount: number;
}

/**
 * Purchase-based estimate, NOT accrual profit or COGS: all recorded purchases
 * and operating expenses are charged in their calendar period. Tax is excluded
 * from revenue; full recorded refunds (including any refunded tax) are deducted.
 */
export function calculateProfitLoss(input: ProfitLossInput) {
  const netSales = money(input.grossSales).minus(money(input.discounts));
  const revenue = netSales.plus(money(input.serviceCharges)).plus(money(input.deliveryFees));
  const totalCosts = money(input.inventoryPurchases).plus(money(input.operatingExpenses));
  return {
    grossSales: toMoneyString(input.grossSales),
    discounts: toMoneyString(input.discounts),
    netSales: toMoneyString(netSales),
    serviceCharges: toMoneyString(input.serviceCharges),
    deliveryFees: toMoneyString(input.deliveryFees),
    revenue: toMoneyString(revenue),
    refunds: toMoneyString(input.refunds),
    inventoryPurchases: toMoneyString(input.inventoryPurchases),
    operatingExpenses: toMoneyString(input.operatingExpenses),
    totalCosts: toMoneyString(totalCosts),
    profitLoss: toMoneyString(revenue.minus(money(input.refunds)).minus(totalCosts)),
    purchaseCount: input.purchaseCount,
    expenseCount: input.expenseCount,
  };
}
