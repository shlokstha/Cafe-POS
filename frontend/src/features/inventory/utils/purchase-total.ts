/** Exact, half-up decimal preview. The API remains authoritative for saved totals. */
export function purchaseTotal(quantity: string, unitCost: string): string | null {
  if (!/^\d+(\.\d{1,3})?$/.test(quantity) || !/^\d+(\.\d{1,2})?$/.test(unitCost)) return null;
  const [wholeQuantity, fractionQuantity = ""] = quantity.split(".");
  const [wholeCost, fractionCost = ""] = unitCost.split(".");
  const thousandths = BigInt(wholeQuantity + fractionQuantity.padEnd(3, "0"));
  const cents = BigInt(wholeCost + fractionCost.padEnd(2, "0"));
  const totalCents = (thousandths * cents + 500n) / 1000n;
  return `${totalCents / 100n}.${String(totalCents % 100n).padStart(2, "0")}`;
}
