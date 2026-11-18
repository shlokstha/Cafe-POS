-- Additive only. Existing expenses are deliberately not changed or reclassified.
CREATE TABLE "InventoryPurchase" (
    "id" UUID NOT NULL,
    "itemName" VARCHAR(120) NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unit" VARCHAR(30) NOT NULL,
    "unitCost" DECIMAL(12,2) NOT NULL,
    "totalCost" DECIMAL(12,2) NOT NULL,
    "purchaseDate" DATE NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "vendor" VARCHAR(120),
    "notes" VARCHAR(1000),
    "receiptUrl" VARCHAR(500),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "InventoryPurchase_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "InventoryPurchase_quantity_check" CHECK ("quantity" > 0 AND "quantity" <= 999999999.999),
    CONSTRAINT "InventoryPurchase_unitCost_check" CHECK ("unitCost" >= 0 AND "unitCost" <= 9999999999.99),
    CONSTRAINT "InventoryPurchase_totalCost_check" CHECK ("totalCost" > 0 AND "totalCost" <= 9999999999.99 AND "totalCost" = ROUND("quantity" * "unitCost", 2)),
    CONSTRAINT "InventoryPurchase_itemName_check" CHECK (length(trim("itemName")) > 0),
    CONSTRAINT "InventoryPurchase_unit_check" CHECK (length(trim("unit")) > 0)
);
CREATE INDEX "InventoryPurchase_purchaseDate_idx" ON "InventoryPurchase"("purchaseDate");
CREATE INDEX "InventoryPurchase_createdById_idx" ON "InventoryPurchase"("createdById");
ALTER TABLE "InventoryPurchase" ADD CONSTRAINT "InventoryPurchase_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
