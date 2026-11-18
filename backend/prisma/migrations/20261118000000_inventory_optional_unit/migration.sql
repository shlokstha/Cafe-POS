-- Unit is no longer collected by the purchase form. Keep the column for legacy
-- records/clients, but allow the empty string used by quantity-only purchases.
-- All quantity, price, total and item-name constraints remain unchanged.
ALTER TABLE "InventoryPurchase"
    DROP CONSTRAINT "InventoryPurchase_unit_check";
